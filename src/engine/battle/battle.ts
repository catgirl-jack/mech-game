import { LOCATIONS } from '../../content/schema';
import { checkBuild, type Build, type Catalogue } from '../build';
import { applyHit, startingCondition, type Impact } from '../damage';
import { RESTART_SHARE, shareOf } from '../heat';
import { hitLocation, type Aim } from '../hit';
import { createRandom } from '../random';
import { directionTo, prospect, type Prospect } from './attack';
import { isWading, reachable, same, type Field, type Point, type Reach } from './field';
import { canSee, distance, SIZES } from './sight';
import {
  ACTIONS,
  findMech,
  isOut,
  MAX_ROUNDS,
  mounted,
  otherSide,
  sideOf,
  SPEED_PER_TILE,
  standing,
  VENT,
  WATER_COOLING,
  type Battle,
  type Mech,
  type Order,
  type Side,
} from './state';

export interface Entrant {
  name: string;
  build: Build;
}

export interface Setup {
  field: Field;
  seed: number;
  player: readonly Entrant[];
  enemy: readonly Entrant[];
}

/** What happened, in order. The screen and the report are both drawn from these. */
export type Event =
  | { type: 'move'; mech: string; path: readonly Point[]; from: Point }
  | {
      type: 'fire';
      mech: string;
      target: string;
      weapon: string;
      aim: Aim;
      prospect: Prospect;
      /** One entry for each shot. An empty list is a miss. */
      shots: readonly (readonly Impact[])[];
      heat: number;
      knockedOut: boolean;
    }
  | { type: 'vent'; mech: string; cooled: number }
  | { type: 'cool'; mech: string; cooled: number; wading: boolean }
  | { type: 'shutdown'; mech: string }
  | { type: 'restart'; mech: string }
  | { type: 'turn'; side: Side; round: number }
  | { type: 'over'; winner: Side | 'draw' };

export type Outcome = { ok: true; battle: Battle; events: readonly Event[] } | { ok: false; reason: string };

/** Sets out both squads. Throws if a build breaks the rules, because a battle must never start with one. */
export function startBattle({ field, seed, player, enemy }: Setup, catalogue: Catalogue): Battle {
  const place = (side: Side, entrants: readonly Entrant[]) =>
    entrants.map(({ name, build }, index): Mech => {
      const result = checkBuild(build, catalogue);
      const chassis = catalogue.chassis.find(({ id }) => id === build.chassis);
      if (!result.legal || !chassis) throw new Error(`${name} cannot fight: ${result.problems.join(' ')}`);
      const at = field.starts[side][index];
      if (!at) throw new Error(`Field "${field.id}" has no room for ${name}`);
      const { report } = result;
      return {
        id: `${side}-${index + 1}`,
        name,
        side,
        build,
        sizeClass: chassis.weightClass,
        size: SIZES[chassis.weightClass].tiles,
        at,
        facing: side === 'player' ? 6 : 2,
        condition: startingCondition(build, chassis),
        heat: 0,
        shutDown: false,
        actions: side === 'player' ? ACTIONS : 0,
        moved: 0,
        fired: [],
        stats: {
          heatLimit: chassis.heatLimit,
          cooling: report.cooling.value,
          stride: Math.max(1, Math.floor(report.speed.value / SPEED_PER_TILE)),
        },
      };
    });
  const mechs = [...place('player', player), ...place('enemy', enemy)];
  return { field, catalogue, seed, round: 1, turn: 'player', mechs, attacks: 0, winner: null };
}

/** Tiles for each action point. A mech that has lost its legs drags itself along. */
export const strideOf = (mech: Mech) => (mech.condition.structure.legs === 0 ? 1 : mech.stats.stride);

/** Where a mech can go with the action points it has left. */
export function movesFor(battle: Battle, mech: Mech): (Reach & { actions: number })[] {
  if (mech.shutDown || isOut(mech)) return [];
  const stride = strideOf(mech);
  // Wrecks stay where they fell and block the way.
  const others = battle.mechs.filter(({ id }) => id !== mech.id);
  return reachable(battle.field, mech, others, stride * mech.actions).map((reach) => ({
    ...reach,
    actions: Math.ceil(reach.cost / stride),
  }));
}

const update = (battle: Battle, id: string, change: (mech: Mech) => Mech): Battle => ({
  ...battle,
  mechs: battle.mechs.map((mech) => (mech.id === id ? change(mech) : mech)),
});

/** After walking, a mech turns to face the closest enemy it can see, or else the way it was going. */
function facingAfter(battle: Battle, mech: Mech, from: Point): number {
  const seen = sideOf(battle, otherSide(mech.side)).filter((enemy) => canSee(battle.field, mech, enemy));
  const closest = seen.sort((a, b) => distance(mech, a) - distance(mech, b))[0];
  return directionTo(closest ? mech : { at: from, size: mech.size }, closest ?? mech);
}

const refuse = (reason: string): Outcome => ({ ok: false, reason });

/** Carries out one order, or says why it is not allowed. The battle passed in is never changed. */
export function giveOrder(battle: Battle, order: Order): Outcome {
  if (battle.winner) return refuse('The battle is over.');
  if (order.type === 'end') return endTurn(battle);

  const mech = findMech(battle, order.mech);
  if (!mech) return refuse('There is no such mech.');
  if (mech.side !== battle.turn) return refuse(`It is not ${mech.name}'s turn.`);
  if (isOut(mech)) return refuse(`${mech.name} is out of the fight.`);
  if (mech.shutDown) return refuse(`${mech.name} is shut down until it cools.`);

  if (order.type === 'vent') {
    if (mech.actions < 1) return refuse(`${mech.name} has no action points left.`);
    if (mech.heat === 0) return refuse(`${mech.name} is already cool.`);
    const cooled = Math.min(VENT, mech.heat);
    return {
      ok: true,
      battle: update(battle, mech.id, (m) => ({ ...m, heat: m.heat - cooled, actions: m.actions - 1 })),
      events: [{ type: 'vent', mech: mech.id, cooled }],
    };
  }

  if (order.type === 'move') {
    const move = movesFor(battle, mech).find(({ at }) => same(at, order.to));
    if (!move) return refuse(`${mech.name} cannot get there this turn.`);
    const before = move.path.at(-2) ?? mech.at;
    let next = update(battle, mech.id, (m) => ({
      ...m,
      at: move.at,
      actions: m.actions - move.actions,
      moved: m.moved + move.path.length,
    }));
    next = update(next, mech.id, (m) => ({ ...m, facing: facingAfter(next, m, before) }));
    return { ok: true, battle: next, events: [{ type: 'move', mech: mech.id, path: move.path, from: mech.at }] };
  }

  const target = findMech(battle, order.target);
  if (!target || target.side === mech.side || isOut(target)) return refuse('There is nothing to shoot at there.');
  const { location, index } = order.slot;
  const key = `${location} ${index}`;
  const gun = mounted(mech, battle.catalogue).find((entry) => entry.key === key);
  if (!gun) return refuse('That weapon is gone.');
  const { weapon } = gun;
  if (mech.fired.includes(key)) return refuse(`${weapon.name} has already fired this turn.`);
  if (mech.actions < weapon.battle.actions) return refuse(`${weapon.name} needs ${weapon.battle.actions} action points.`);
  const odds = prospect(battle, mech, target, weapon, order.aim);
  if (odds === 'too far') return refuse('The target is out of range.');
  if (odds === 'no clear line') return refuse('There is no clear line to the target.');

  const dice = createRandom(battle.seed, `attack ${battle.attacks}`);
  let condition = target.condition;
  const shots: (readonly Impact[])[] = [];
  for (let shot = 0; shot < odds.shots; shot += 1) {
    if (!dice.chance(odds.chance.value)) shots.push([]);
    else {
      const hit = applyHit(condition, hitLocation(dice, order.aim), odds.damage, dice);
      condition = hit.condition;
      shots.push(hit.impacts);
    }
  }
  const knockedOut = condition.structure.torso === 0 || condition.structure.head === 0;
  let next = update(battle, mech.id, (m) => ({
    ...m,
    facing: directionTo(m, target),
    heat: m.heat + weapon.heat,
    actions: m.actions - weapon.battle.actions,
    fired: [...m.fired, key],
  }));
  next = { ...update(next, target.id, (m) => ({ ...m, condition })), attacks: battle.attacks + 1 };
  const events: Event[] = [
    {
      type: 'fire',
      mech: mech.id,
      target: target.id,
      weapon: weapon.id,
      aim: order.aim,
      prospect: odds,
      shots,
      heat: weapon.heat,
      knockedOut,
    },
  ];
  return finish(next, events);
}

/** A side has lost once nobody on it can fight, because every mech is out or has nothing left to shoot with. */
function finish(battle: Battle, events: readonly Event[]): Outcome {
  const canFight = (side: Side) => sideOf(battle, side).some((mech) => mounted(mech, battle.catalogue).length > 0);
  const [player, enemy] = [canFight('player'), canFight('enemy')];
  if (player && enemy) return { ok: true, battle, events };
  const winner = player ? 'player' : enemy ? 'enemy' : 'draw';
  return { ok: true, battle: { ...battle, winner }, events: [...events, { type: 'over', winner }] };
}

function endTurn(battle: Battle): Outcome {
  const events: Event[] = [];
  let next = battle;
  // The side that has just acted cools down, and shuts down if it is still over its limit.
  for (const mech of sideOf(battle, battle.turn)) {
    const wading = isWading(battle.field, mech.at, mech.size);
    const cooled = Math.min(mech.heat, mech.stats.cooling + (wading ? WATER_COOLING : 0));
    const heat = mech.heat - cooled;
    const { heatLimit } = mech.stats;
    const shutDown = mech.shutDown ? heat > shareOf(heatLimit, RESTART_SHARE) : heat > heatLimit;
    next = update(next, mech.id, (m) => ({ ...m, heat, shutDown, actions: 0 }));
    if (cooled > 0) events.push({ type: 'cool', mech: mech.id, cooled, wading });
    if (shutDown && !mech.shutDown) events.push({ type: 'shutdown', mech: mech.id });
    if (!shutDown && mech.shutDown) events.push({ type: 'restart', mech: mech.id });
  }
  const turn = otherSide(battle.turn);
  const round = battle.round + (turn === 'player' ? 1 : 0);
  if (round > MAX_ROUNDS) {
    return { ok: true, battle: { ...next, winner: 'draw' }, events: [...events, { type: 'over', winner: 'draw' }] };
  }
  next = {
    ...next,
    turn,
    round,
    mechs: next.mechs.map((mech) =>
      mech.side === turn && !isOut(mech) ? { ...mech, actions: ACTIONS, moved: 0, fired: [] } : mech,
    ),
  };
  return { ok: true, battle: next, events: [...events, { type: 'turn', side: turn, round }] };
}

/** Plays a battle again from its setup and orders. The same ones always give the same result. */
export function replay(setup: Setup, orders: readonly Order[], catalogue: Catalogue) {
  let battle = startBattle(setup, catalogue);
  const events: Event[] = [];
  orders.forEach((order, index) => {
    const outcome = giveOrder(battle, order);
    if (!outcome.ok) throw new Error(`Order ${index + 1} is not allowed: ${outcome.reason}`);
    battle = outcome.battle;
    events.push(...outcome.events);
  });
  return { battle, events };
}

/** Armour and structure left on a mech, for bars and reports. */
export const strength = (mech: Mech) =>
  isOut(mech) ? 0 : LOCATIONS.reduce((sum, l) => sum + mech.condition.armour[l] + mech.condition.structure[l], 0);

export { standing };
