import { LOCATIONS, type Chassis, type Location, type System, type Weapon } from '../content/schema';
import { checkBuild, type Build, type Catalogue } from './build';
import { runFight } from './clock';
import { applyHit, startingCondition, type Condition, type Impact } from './damage';
import { endRound, isHot, shareOf } from './heat';
import { hitChance, hitLocation } from './hit';
import { checkOrders, type Orders } from './orders';
import { createRandom, type Random } from './random';
import type { Stat } from './stat';

export const CLOSEST = 20;
/** A withdrawing mech gets away at once at this distance. */
export const ESCAPE = 1000;
/** Otherwise it gets away after this many rounds on the move. It does not fire, and can be hit throughout. */
export const WITHDRAW_ROUNDS = 4;
/** Walking backwards is slower than walking forwards. This is a percentage of full speed. */
export const BACKING_SPEED = 50;

export const SIDES = ['player', 'enemy'] as const;
export type Side = (typeof SIDES)[number];
const other = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');

export interface Fighter {
  name: string;
  build: Build;
  orders: Orders;
}

export interface FightSetup {
  seed: number;
  /** How far apart the mechs start, in metres. */
  distance: number;
  player: Fighter;
  enemy: Fighter;
}

export interface ShotLog {
  weapon: Weapon;
  location: Location;
  chance: Stat;
  /** The roll, from 1 to 100. It hits if this is no more than the chance. */
  roll: number;
  hit: boolean;
  impacts: readonly Impact[];
}

/** Why a working weapon did not fire. */
export type HeldReason = 'range' | 'heat' | 'power';

export interface SideLog {
  /** How far the mech moved towards the enemy. Negative means it backed away. */
  moved: number;
  shots: readonly ShotLog[];
  held: readonly { weapon: Weapon; location: Location; reason: HeldReason }[];
  heat: Stat;
  /** The mech was shut down during this round. */
  wasShutDown: boolean;
  withdrawing: boolean;
}

export type Exit = 'torso' | 'head' | 'escaped' | 'surrendered';

export interface FighterState {
  condition: Condition;
  heat: number;
  shutDown: boolean;
  /** Rounds spent getting away so far. */
  withdrawn: number;
  /** How this mech left the fight, or null while it is still in it. */
  exit: Exit | null;
}

export interface FightState {
  distance: number;
  player: FighterState;
  enemy: FighterState;
  /** What happened in the round that led here. The start of a fight has none. */
  log: Readonly<Record<Side, SideLog>> | null;
}

export interface Fight {
  setup: FightSetup;
  states: readonly FightState[];
  rounds: number;
  /** Null means a draw. */
  winner: Side | null;
  /** How the losing side left, or how both did in a draw. Null means time ran out. */
  ending: Exit | null;
}

interface Machine {
  orders: Orders;
  chassis: Chassis;
  speed: number;
  /** Torso armour and structure at the start of the fight. */
  torso: number;
  dice: Random;
}

type Item = Weapon | System;
interface Mounted {
  item: Item;
  location: Location;
}

const torsoLeft = ({ armour, structure }: Condition) => armour.torso + structure.torso;

export function fight(setup: FightSetup, catalogue: Catalogue): Fight {
  if (!Number.isInteger(setup.distance) || setup.distance < CLOSEST || setup.distance >= ESCAPE) {
    throw new RangeError(`A fight must start from ${CLOSEST} to ${ESCAPE - 1} metres apart, not ${setup.distance}`);
  }
  const items = new Map<string, Item>([...catalogue.weapons, ...catalogue.systems].map((item) => [item.id, item]));
  const machines = { player: prepare('player'), enemy: prepare('enemy') };

  function prepare(side: Side): Machine {
    const { name, build, orders } = setup[side];
    const result = checkBuild(build, catalogue);
    const problems = [...result.problems, ...checkOrders(orders)];
    const chassis = catalogue.chassis.find((entry) => entry.id === build.chassis);
    if (problems.length > 0 || !result.report || !chassis) throw new Error(`${name} cannot fight. ${problems.join(' ')}`);
    return {
      orders,
      chassis,
      speed: result.report.speed.value,
      torso: build.armour.torso + chassis.structure.torso,
      dice: createRandom(setup.seed, side),
    };
  }

  const working = ({ equipment }: Condition): Mounted[] =>
    LOCATIONS.flatMap((location) =>
      equipment[location].flatMap((id) => {
        const item = items.get(id);
        return item ? [{ item, location }] : [];
      }),
    );
  const weaponsOf = (mounted: Mounted[]) =>
    mounted.flatMap(({ item, location }) => ('damage' in item ? [{ weapon: item, location }] : []));
  const systemsOf = (mounted: Mounted[]) => mounted.flatMap(({ item }) => ('damage' in item ? [] : [item]));

  const speedOf = (side: Side, { condition, shutDown }: FighterState) =>
    shutDown || condition.structure.legs === 0 ? 0 : machines[side].speed;

  /** A pilot withdraws when ordered to, or when there is nothing left to fight with, if the mech can walk. */
  function isWithdrawing(side: Side, { condition }: FighterState) {
    if (condition.structure.legs === 0) return false;
    const { orders, torso } = machines[side];
    const ordered = orders.retreat > 0 && torsoLeft(condition) * 100 <= torso * orders.retreat;
    return ordered || weaponsOf(working(condition)).length === 0;
  }

  /**
   * Works out where both mechs end up. A mech closing in uses as much speed as it needs to reach its range,
   * so backing away delays a faster mech but cannot hold it off forever.
   */
  function move(state: FightState): { distance: number; moved: Record<Side, number> } {
    const { distance } = state;
    const wanted = (side: Side) => (isWithdrawing(side, state[side]) ? Infinity : machines[side].orders.range);
    const moved: Record<Side, number> = { player: 0, enemy: 0 };

    const backing = SIDES.filter((side) => wanted(side) > distance);
    for (const side of backing) {
      const speed = speedOf(side, state[side]);
      moved[side] = isWithdrawing(side, state[side])
        ? -speed
        : -Math.min(shareOf(speed, BACKING_SPEED), wanted(side) - distance);
    }
    // Two mechs backing away together stop when the longer-ranged one is happy.
    if (backing.length === 2) {
      const room = Math.max(...SIDES.map(wanted)) - distance;
      moved.player = -Math.min(-moved.player, room);
      moved.enemy = -Math.min(-moved.enemy, room + moved.player);
    }

    let gap = distance - moved.player - moved.enemy;
    // The mech that wants to be closest moves last, so that two closing mechs never walk past each other.
    const closing = SIDES.filter((side) => !backing.includes(side)).sort((a, b) => wanted(b) - wanted(a));
    for (const side of closing) {
      moved[side] = Math.min(speedOf(side, state[side]), Math.max(0, gap - Math.max(CLOSEST, wanted(side))));
      gap -= moved[side];
    }
    return { distance: gap, moved };
  }

  function shoot(side: Side, state: FightState, distance: number) {
    const shooter = state[side];
    const target = state[other(side)];
    const { orders, chassis, dice } = machines[side];
    const mounted = working(shooter.condition);
    const cooling = systemsOf(mounted).reduce((sum, system) => sum + system.cooling, chassis.cooling);
    const shots: ShotLog[] = [];
    const held: SideLog['held'][number][] = [];
    let condition = target.condition;
    const fired: { label: string; value: number }[] = [];

    if (!shooter.shutDown && !isWithdrawing(side, shooter)) {
      const hot = isHot(shooter.heat, chassis.heatLimit);
      const targetSpeed = speedOf(other(side), target);
      const ready = weaponsOf(mounted).flatMap(({ weapon, location }) => {
        const chance = hitChance({
          weapon,
          distance,
          aim: orders.aim,
          targetSpeed,
          targetShutDown: target.shutDown,
          hot,
        });
        if (chance) return [{ weapon, location, chance }];
        held.push({ weapon, location, reason: 'range' });
        return [];
      });
      // Fire the weapons that do the most for their heat first, so that holding fire costs as little as possible.
      const worth = ({ weapon, chance }: (typeof ready)[number]) => chance.value * weapon.damage * weapon.shots;
      ready.sort((a, b) => worth(b) * Math.max(1, a.weapon.heat) - worth(a) * Math.max(1, b.weapon.heat));

      let heatRoom = shareOf(chassis.heatLimit, orders.heat) + cooling - shooter.heat;
      let powerRoom = systemsOf(mounted).reduce((sum, system) => sum + system.power, chassis.power);
      for (const { weapon, location, chance } of ready) {
        if (weapon.heat > 0 && weapon.heat > heatRoom) held.push({ weapon, location, reason: 'heat' });
        else if (weapon.power > powerRoom) held.push({ weapon, location, reason: 'power' });
        else {
          heatRoom -= weapon.heat;
          powerRoom -= weapon.power;
          fired.push({ label: weapon.name, value: weapon.heat });
          for (let shot = 0; shot < weapon.shots; shot += 1) {
            const roll = dice.int(1, 100);
            const hit = roll <= chance.value;
            let impacts: readonly Impact[] = [];
            if (hit) {
              const struck = applyHit(condition, hitLocation(dice, orders.aim), weapon.damage, dice);
              condition = struck.condition;
              impacts = struck.impacts;
            }
            shots.push({ weapon, location, chance, roll, hit, impacts });
          }
        }
      }
    }
    const heat = endRound({
      heat: shooter.heat,
      limit: chassis.heatLimit,
      cooling,
      fired,
      shutDown: shooter.shutDown,
    });
    return { shots, held, heat, targetCondition: condition };
  }

  function exitOf(condition: Condition, withdrawn: number, distance: number): Exit | null {
    if (condition.structure.torso === 0) return 'torso';
    if (condition.structure.head === 0) return 'head';
    if (withdrawn >= WITHDRAW_ROUNDS || (withdrawn > 0 && distance >= ESCAPE)) return 'escaped';
    if (condition.structure.legs === 0 && weaponsOf(working(condition)).length === 0) return 'surrendered';
    return null;
  }

  function step(state: FightState): FightState {
    const { distance, moved } = move(state);
    const attack = { player: shoot('player', state, distance), enemy: shoot('enemy', state, distance) };

    const after = (side: Side): FighterState => {
      const condition = attack[other(side)].targetCondition;
      const { heat } = attack[side];
      const { withdrawn, shutDown } = state[side];
      const leaving = withdrawn + (isWithdrawing(side, state[side]) && !shutDown ? 1 : 0);
      return {
        condition,
        heat: heat.heat.value,
        shutDown: heat.shutDown,
        withdrawn: leaving,
        exit: exitOf(condition, leaving, distance),
      };
    };
    const log = (side: Side): SideLog => ({
      moved: moved[side],
      shots: attack[side].shots,
      held: attack[side].held,
      heat: attack[side].heat.heat,
      wasShutDown: state[side].shutDown,
      withdrawing: isWithdrawing(side, state[side]),
    });
    return {
      distance,
      player: after('player'),
      enemy: after('enemy'),
      log: { player: log('player'), enemy: log('enemy') },
    };
  }

  const start = (side: Side): FighterState => ({
    condition: startingCondition(setup[side].build, machines[side].chassis),
    heat: 0,
    shutDown: false,
    withdrawn: 0,
    exit: null,
  });
  const { states, rounds } = runFight<FightState>(
    { distance: setup.distance, player: start('player'), enemy: start('enemy'), log: null },
    { step, isOver: ({ player, enemy }) => player.exit !== null || enemy.exit !== null },
  );

  const last = states[rounds] as FightState;
  const out = SIDES.filter((side) => last[side].exit !== null);
  const [loser] = out;
  return {
    setup,
    states,
    rounds,
    winner: out.length === 1 && loser ? other(loser) : null,
    ending: loser ? last[loser].exit : null,
  };
}

