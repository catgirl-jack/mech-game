import { LOCATIONS, type Location, type Weapon } from '../content/schema';
import type { Catalogue } from './build';
import { fight, SIDES, type Fight, type FightSetup, type Side } from './fight';

/**
 * Where a mech's damage went. Everything it could have done, if every weapon fired every round at its listed
 * accuracy, is either done or lost for one of these reasons.
 */
export const LOSSES = ['range', 'heat', 'shutDown', 'broken', 'withdrawing', 'power', 'aim', 'luck', 'wasted'] as const;
export type Loss = (typeof LOSSES)[number];

export interface WeaponReport {
  weapon: Weapon;
  /** How many were fitted at the start. */
  count: number;
  shots: number;
  hits: number;
  damage: number;
}

export interface SideReport {
  /** Damage possible over the whole fight. */
  possible: number;
  done: number;
  /** Damage lost for each reason. Luck is negative when the dice were kind. */
  lost: Readonly<Record<Loss, number>>;
  weapons: readonly WeaponReport[];
  /** Armour and structure at the start. */
  toughness: number;
  shutDownRounds: number;
  partsLost: readonly { round: number; location: Location; destroyed: boolean; items: readonly string[] }[];
}

/** What did most to decide a fight. */
export type Cause = Loss | 'guns' | 'armour';

export interface BattleReport {
  sides: Readonly<Record<Side, SideReport>>;
  /** Null for a draw. */
  cause: Cause | null;
}

/** Works in hundredths of a point, because chances are percentages, and rounds only at the end. */
const POINT = 100;

function reportSide(side: Side, { setup, states }: Fight, catalogue: Catalogue): SideReport {
  const { build } = setup[side];
  const weaponNamed = new Map(catalogue.weapons.map((weapon) => [weapon.id, weapon]));
  const fitted = LOCATIONS.flatMap((location) =>
    build.equipment[location].flatMap((id) => weaponNamed.get(id) ?? []),
  );
  const chassis = catalogue.chassis.find(({ id }) => id === build.chassis);
  const byWeapon = new Map<string, WeaponReport>();
  for (const weapon of fitted) {
    const entry = byWeapon.get(weapon.id) ?? { weapon, count: 0, shots: 0, hits: 0, damage: 0 };
    byWeapon.set(weapon.id, { ...entry, count: entry.count + 1 });
  }

  const best = (weapon: Weapon) => weapon.damage * weapon.shots * weapon.accuracy;
  const eachRound = fitted.reduce((sum, weapon) => sum + best(weapon), 0);
  const lost = Object.fromEntries(LOSSES.map((loss) => [loss, 0])) as Record<Loss, number>;
  const partsLost: SideReport['partsLost'][number][] = [];
  let shutDownRounds = 0;
  let done = 0;
  const enemy = side === 'player' ? 'enemy' : 'player';

  states.forEach(({ log }, round) => {
    if (!log) return;
    const { shots, held, wasShutDown, withdrawing } = log[side];
    let accounted = 0;
    for (const { weapon, reason } of held) {
      lost[reason] += best(weapon);
      accounted += best(weapon);
    }
    for (const { weapon, chance, hit, impacts } of shots) {
      const expected = weapon.damage * chance.value;
      const actual = impacts.reduce((sum, impact) => sum + impact.armourLost + impact.structureLost, 0);
      lost.aim += weapon.damage * weapon.accuracy - expected;
      const landed = hit ? weapon.damage : 0;
      lost.luck += expected - landed * POINT;
      // The last hits can do more than was needed, or strike a mech that is already down.
      lost.wasted += (landed - actual) * POINT;
      done += actual * POINT;
      accounted += weapon.damage * weapon.accuracy;
      const entry = byWeapon.get(weapon.id);
      if (entry) {
        entry.shots += 1;
        entry.hits += hit ? 1 : 0;
        entry.damage += actual;
      }
    }
    // Whatever is left did not get as far as choosing whether to fire.
    const silent = eachRound - accounted;
    if (wasShutDown) shutDownRounds += 1;
    lost[wasShutDown ? 'shutDown' : withdrawing ? 'withdrawing' : 'broken'] += silent;

    for (const { location, destroyed, broken } of log[enemy].shots.flatMap(({ impacts }) => impacts)) {
      if (destroyed || broken.length > 0) partsLost.push({ round, location, destroyed, items: broken });
    }
  });

  return {
    possible: (eachRound * (states.length - 1)) / POINT,
    done: done / POINT,
    lost: Object.fromEntries(LOSSES.map((loss) => [loss, lost[loss] / POINT])) as Record<Loss, number>,
    weapons: [...byWeapon.values()],
    toughness: LOCATIONS.reduce((sum, location) => sum + build.armour[location] + (chassis?.structure[location] ?? 0), 0),
    shutDownRounds,
    partsLost,
  };
}

/** The share of possible damage lost for a reason, from 0 to 1. */
export const lostShare = ({ possible, lost }: SideReport, loss: Loss) => (possible > 0 ? lost[loss] / possible : 0);

/**
 * Picks what did most to decide the fight: the biggest gap between the two sides, measured as a share. Being
 * out of range for half your damage counts the same as bringing half the guns.
 */
function findCause(winner: SideReport, loser: SideReport): Cause {
  const gaps: [Cause, number][] = [
    ['guns', 1 - loser.possible / winner.possible],
    ['armour', 1 - loser.toughness / winner.toughness],
    ...LOSSES.filter((loss) => loss !== 'wasted').map((loss): [Cause, number] => [loss, lostShare(loser, loss) - lostShare(winner, loss)]),
  ];
  return gaps.reduce((most, gap) => (gap[1] > most[1] ? gap : most))[0];
}

export function reportBattle(result: Fight, catalogue: Catalogue): BattleReport {
  const sides = { player: reportSide('player', result, catalogue), enemy: reportSide('enemy', result, catalogue) };
  const { winner } = result;
  const loser = SIDES.find((side) => side !== winner);
  return { sides, cause: winner && loser ? findCause(sides[winner], sides[loser]) : null };
}

/**
 * How many of a set of fights this mech wins, using the same fixed dice every time. Two builds can then be
 * compared fairly, and a player can tell bad luck from a bad plan.
 */
export function countWins(setup: FightSetup, catalogue: Catalogue, fights = 100): number {
  let wins = 0;
  for (let seed = 0; seed < fights; seed += 1) {
    if (fight({ ...setup, seed }, catalogue).winner === 'player') wins += 1;
  }
  return wins;
}
