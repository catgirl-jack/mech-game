import { LOCATIONS, type Chassis, type Location, type System, type Weapon } from '../content/schema';
import { total, type Stat, type StatPart } from './stat';

/** Each point of armour stops one point of damage. */
export const ARMOUR_WEIGHT = 20;
export const ARMOUR_COST = 500;
/** Engine strength needed to carry one tonne one tile for each action point. */
const DRIVE_PER_TILE = 75;

/** The most items one location can list. It keeps damaged or edited saves from slowing the game down. */
const MAX_ITEMS = 40;

export interface Catalogue {
  chassis: readonly Chassis[];
  weapons: readonly Weapon[];
  systems: readonly System[];
}

/** What the player chose. This is what gets saved, so it holds ids and never copies of stats. */
export interface Build {
  chassis: string;
  armour: Record<Location, number>;
  /** The ids of the weapons and systems in each location. An id can appear more than once. */
  equipment: Record<Location, readonly string[]>;
}

export interface Limit {
  used: Stat;
  /** The most allowed. */
  limit: Stat;
}

export interface BuildReport {
  weight: Limit;
  power: Limit;
  space: Record<Location, Limit>;
  armour: Record<Location, Limit>;
  /** Heat made in a turn if every weapon fires. */
  heat: Stat;
  /** Heat removed each turn. Heat may be higher than this, but the mech will then warm up. */
  cooling: Stat;
  /** How many tiles one action point carries it. */
  speed: Stat;
  cost: Stat;
}

export type BuildResult =
  | { legal: true; problems: readonly []; report: BuildReport }
  /** The report is missing only when the build is too broken to add up, such as an unknown part. */
  | { legal: false; problems: readonly string[]; report: BuildReport | null };

export const LOCATION_NAMES: Record<Location, string> = {
  head: 'Head',
  torso: 'Torso',
  leftArm: 'Left arm',
  rightArm: 'Right arm',
  legs: 'Legs',
};

const byLocation = <Value>(make: (location: Location) => Value) =>
  Object.fromEntries(LOCATIONS.map((location) => [location, make(location)])) as Record<Location, Value>;

type Item = Weapon | System;
const isWeapon = (item: Item): item is Weapon => 'damage' in item;

/** Lists each kind of item once, with its working, for example "2 × 4000". */
function itemParts(items: readonly Item[], read: (item: Item) => number): StatPart[] {
  const counts = new Map<Item, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts]
    .filter(([item]) => read(item) > 0)
    .map(([item, count]) => ({
      label: item.name,
      value: read(item) * count,
      ...(count > 1 ? { working: `${count} × ${read(item)}` } : {}),
    }));
}

/** Works out every stat of a build, and says why it cannot be used if it breaks a rule. */
export function checkBuild(build: Build, catalogue: Catalogue): BuildResult {
  const chassis = catalogue.chassis.find((entry) => entry.id === build.chassis);
  if (!chassis) return { legal: false, problems: [`There is no chassis called "${build.chassis}".`], report: null };

  const known = new Map<string, Item>([...catalogue.weapons, ...catalogue.systems].map((item) => [item.id, item]));
  const broken: string[] = [];
  const items = byLocation<Item[]>(() => []);
  for (const location of LOCATIONS) {
    const where = LOCATION_NAMES[location];
    const points = build.armour[location];
    if (!Number.isSafeInteger(points) || points < 0) {
      broken.push(`${where} armour must be a whole number, 0 or more, but is ${points}.`);
    }
    // A save file could have been edited, so the types cannot be trusted here.
    const ids: unknown = build.equipment[location];
    if (!Array.isArray(ids)) {
      broken.push(`${where} has no list of equipment.`);
      continue;
    }
    if (ids.length > MAX_ITEMS) {
      broken.push(`${where} lists ${ids.length} items. The most is ${MAX_ITEMS}.`);
      continue;
    }
    for (const id of ids as readonly string[]) {
      const item = known.get(id);
      if (item) items[location].push(item);
      else broken.push(`${where} has an unknown item called "${id}".`);
    }
  }
  if (broken.length > 0) return { legal: false, problems: broken, report: null };

  const all = LOCATIONS.flatMap((location) => items[location]);
  const weapons = all.filter(isWeapon);
  const systems = all.filter((item): item is System => !isWeapon(item));
  const points = LOCATIONS.reduce((sum, location) => sum + build.armour[location], 0);
  const armourPart = (each: number, unit: string): StatPart[] =>
    points > 0 ? [{ label: 'Armour', value: points * each, working: `${points} points × ${each} ${unit}` }] : [];
  const fromChassis = (value: number): StatPart => ({ label: chassis.name, value });

  const weight = total('Weight', 'kg', [
    { label: `${chassis.name} frame`, value: chassis.frameWeight },
    ...armourPart(ARMOUR_WEIGHT, 'kg'),
    ...itemParts(all, (item) => item.weight),
  ]);

  const report: BuildReport = {
    weight: {
      used: weight,
      limit: total('Weight limit', 'kg', [fromChassis(chassis.maxWeight)]),
    },
    power: {
      used: total('Power needed', 'power', itemParts(weapons, (item) => item.power)),
      limit: total('Power supply', 'power', [
        fromChassis(chassis.power),
        ...itemParts(systems, (item) => item.power),
      ]),
    },
    space: byLocation((location) => ({
      used: total(`${LOCATION_NAMES[location]} space`, 'slots', itemParts(items[location], (item) => item.space)),
      limit: total(`${LOCATION_NAMES[location]} space limit`, 'slots', [fromChassis(chassis.space[location])]),
    })),
    armour: byLocation((location) => ({
      used: total(`${LOCATION_NAMES[location]} armour`, 'points', [{ label: 'Fitted', value: build.armour[location] }]),
      limit: total(`${LOCATION_NAMES[location]} armour limit`, 'points', [fromChassis(chassis.maxArmour[location])]),
    })),
    heat: total('Heat if everything fires', 'heat a turn', itemParts(weapons, (item) => (item as Weapon).heat)),
    cooling: total('Cooling', 'heat a turn', [
      fromChassis(chassis.cooling),
      ...itemParts(systems, (item) => (item as System).cooling),
    ]),
    speed: total('Stride', 'tiles', [
      {
        label: chassis.name,
        value: Math.max(1, Math.floor((chassis.drive * 1000) / weight.value / DRIVE_PER_TILE)),
        working: `${chassis.drive} engine ÷ ${weight.value / 1000} t ÷ ${DRIVE_PER_TILE}, rounded down`,
      },
    ]),
    cost: total('Cost', 'credits', [
      { label: `${chassis.name} chassis`, value: chassis.cost },
      ...armourPart(ARMOUR_COST, 'credits'),
      ...itemParts(all, (item) => item.cost),
    ]),
  };

  const problems: string[] = [];
  if (weapons.length === 0) problems.push('The mech has no weapons. Fit at least one.');
  const limits = [report.weight, report.power, ...LOCATIONS.flatMap((l) => [report.space[l], report.armour[l]])];
  for (const { used, limit } of limits) {
    const over = used.value - limit.value;
    if (over > 0) {
      problems.push(
        `${used.label} is over the limit by ${over}: ${used.value} used, ${limit.value} allowed (${used.unit}).`,
      );
    }
  }
  if (problems.length > 0) return { legal: false, problems, report };
  return { legal: true, problems: [], report };
}
