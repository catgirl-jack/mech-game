import { LOCATIONS, type Chassis, type Location } from '../content/schema';
import { ARMOUR_WEIGHT, checkBuild, type Build, type Catalogue } from '../engine/build';
import { fight, type Fighter } from '../engine/fight';
import { AIMS, type Aim } from '../engine/hit';
import { createRandom, type Random } from '../engine/random';

const pick = <Value>(dice: Random, list: readonly Value[]) => list[dice.int(0, list.length - 1)] as Value;

/** Makes a sensible random mech: one or two kinds of weapon, some cooling, and armour with what is left. */
export function randomFighter(dice: Random, chassis: Chassis, catalogue: Catalogue): Fighter {
  const kinds = Array.from({ length: dice.int(1, 2) }, () => pick(dice, catalogue.weapons));
  const equipment = Object.fromEntries(LOCATIONS.map((l) => [l, [] as string[]])) as Record<Location, string[]>;
  const space = { ...chassis.space };
  let weight = chassis.maxWeight - chassis.frameWeight;
  let power = chassis.power;

  const maxPoints = LOCATIONS.reduce((sum, location) => sum + chassis.maxArmour[location], 0);
  const armourShare = dice.int(3, 10);
  weight -= Math.floor((maxPoints * armourShare) / 10) * ARMOUR_WEIGHT;

  const fit = (id: string, itemWeight: number, size: number) => {
    const places = LOCATIONS.filter((location) => space[location] >= size);
    if (places.length === 0 || itemWeight > weight) return false;
    const place = pick(dice, places);
    equipment[place].push(id);
    space[place] -= size;
    weight -= itemWeight;
    return true;
  };
  const weapons = dice.int(1, 8);
  for (let index = 0; index < weapons; index += 1) {
    const weapon = pick(dice, kinds);
    if (weapon.power <= power && fit(weapon.id, weapon.weight, weapon.space)) power -= weapon.power;
  }
  for (const system of catalogue.systems) {
    for (let count = dice.int(0, 6); count > 0; count -= 1) fit(system.id, system.weight, system.space);
  }

  const armour = Object.fromEntries(
    LOCATIONS.map((location) => [location, Math.floor((chassis.maxArmour[location] * armourShare) / 10)]),
  ) as Build['armour'];
  const furthest = Math.min(...kinds.map(({ range }) => range));
  return {
    name: 'Candidate',
    build: { chassis: chassis.id, armour, equipment },
    orders: {
      range: Math.max(50, Math.min(900, pick(dice, [50, Math.floor(furthest / 2), furthest]))),
      aim: pick(dice, Object.keys(AIMS) as Aim[]),
      heat: pick(dice, [50, 100, 100, 150]),
      retreat: 0,
    },
  };
}

/** The share of fights won, from 0 to 1. A draw counts as half. */
export function winRate(player: Fighter, enemy: Fighter, distance: number, fights: number, catalogue: Catalogue, from = 0) {
  let score = 0;
  for (let seed = from; seed < from + fights; seed += 1) {
    const { winner } = fight({ seed, distance, player, enemy }, catalogue);
    score += winner === 'player' ? 1 : winner === null ? 0.5 : 0;
  }
  return score / fights;
}

export interface Candidate {
  fighter: Fighter;
  rate: number;
}

/** Looks for the best mechs against one enemy: many quick tries, then longer tests of the most promising. */
export function findBest(options: {
  enemy: Fighter;
  distance: number;
  weightLimit: number;
  catalogue: Catalogue;
  tries: number;
  seed?: number;
}): Candidate[] {
  const { enemy, distance, weightLimit, catalogue, tries, seed = 1 } = options;
  const dice = createRandom(seed, 'search');
  const allowed = catalogue.chassis.filter(({ maxWeight }) => maxWeight <= weightLimit);
  let pool: Fighter[] = [];
  while (pool.length < tries) {
    const fighter = randomFighter(dice, pick(dice, allowed), catalogue);
    if (checkBuild(fighter.build, catalogue).legal) pool.push(fighter);
  }
  let ranked: Candidate[] = [];
  // Each stage uses new seeds, so a mech that was only lucky falls away.
  let from = 1_000;
  for (const [fights, keep] of [
    [10, Math.ceil(tries / 10)],
    [60, 12],
    [400, 12],
  ] as const) {
    ranked = pool
      .map((fighter) => ({ fighter, rate: winRate(fighter, enemy, distance, fights, catalogue, from) }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, keep);
    pool = ranked.map(({ fighter }) => fighter);
    from += fights;
  }
  return ranked;
}

/** A short description, such as "Drover: 2 Slug cannon, 1 Heat sink, 224 armour". */
export function describe({ build, orders }: Fighter, catalogue: Catalogue): string {
  const names = new Map([...catalogue.weapons, ...catalogue.systems].map(({ id, name }) => [id, name]));
  const counts = new Map<string, number>();
  for (const id of LOCATIONS.flatMap((location) => build.equipment[location])) counts.set(id, (counts.get(id) ?? 0) + 1);
  const parts = [...counts].sort().map(([id, count]) => `${count} ${names.get(id) ?? id}`);
  const armour = LOCATIONS.reduce((sum, location) => sum + build.armour[location], 0);
  const chassis = catalogue.chassis.find(({ id }) => id === build.chassis)?.name ?? build.chassis;
  return `${chassis}: ${parts.join(', ')}, ${armour} armour (range ${orders.range}, aim ${orders.aim}, heat ${orders.heat}%)`;
}
