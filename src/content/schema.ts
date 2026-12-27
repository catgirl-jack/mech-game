/**
 * The shape of the game's content, and the checks every entry must pass.
 *
 * Units: weight in kilograms, range in metres, cost in credits. Everything is a whole number, so that
 * results are identical on every machine.
 */

export const WEAPON_TYPES = ['energy', 'ballistic', 'missile'] as const;
export const WEIGHT_CLASSES = ['light', 'medium', 'heavy'] as const;
export const LOCATIONS = ['head', 'torso', 'leftArm', 'rightArm', 'legs'] as const;

export type Location = (typeof LOCATIONS)[number];

export interface Weapon {
  id: string;
  name: string;
  type: (typeof WEAPON_TYPES)[number];
  weight: number;
  space: number;
  heat: number;
  power: number;
  cost: number;
  /** Damage done by each shot that hits. */
  damage: number;
  /** Shots fired each round. Each one rolls to hit by itself. */
  shots: number;
  /** The chance to hit, as a percentage, before anything else is counted. */
  accuracy: number;
  /** Closer than this, the weapon is hard to aim. */
  minRange: number;
  /** It cannot fire further than this. */
  range: number;
  /** How it works on the battlefield. The fields above are for the duels, and go when the duels do. */
  battle: {
    /** Damage done by each shot that hits. */
    damage: number;
    shots: number;
    accuracy: number;
    /** Reach in tiles. Closer than `minRange`, the weapon is hard to aim. */
    minRange: number;
    range: number;
    /** Action points needed to fire it. */
    actions: number;
    /** It drops shots from above, so it needs no clear line and ignores cover. */
    indirect: boolean;
  };
}

/** Equipment that is not a weapon, such as a heat sink or an extra generator. */
export interface System {
  id: string;
  name: string;
  weight: number;
  space: number;
  /** Heat removed each round. */
  cooling: number;
  /** Power it adds. */
  power: number;
  cost: number;
}

export interface Chassis {
  id: string;
  name: string;
  weightClass: (typeof WEIGHT_CLASSES)[number];
  /** The most the finished mech may weigh, including the frame. */
  maxWeight: number;
  frameWeight: number;
  power: number;
  cooling: number;
  /** Going over this shuts the mech down. */
  heatLimit: number;
  /** Engine strength, in tonne-metres a round. Divide it by the mech's weight to get its speed. */
  drive: number;
  cost: number;
  /** Space for equipment in each location. */
  space: Record<Location, number>;
  /** The most armour each location can carry. */
  maxArmour: Record<Location, number>;
  /** The damage each location can take once its armour is gone. */
  structure: Record<Location, number>;
}

/** A fight on offer: who is waiting, how far away, and how heavy a mech may be sent. */
export interface Contract {
  id: string;
  name: string;
  brief: string;
  distance: number;
  /** The heaviest chassis allowed, by its weight limit. */
  weightLimit: number;
  enemy: {
    name: string;
    build: { chassis: string; armour: Record<Location, number>; equipment: Record<Location, readonly string[]> };
    orders: { range: number; aim: 'any' | 'torso' | 'arms' | 'legs'; heat: number; retreat: number };
  };
}

/** The heaviest a finished mech may be in each class. */
export const CLASS_LIMITS: Record<(typeof WEIGHT_CLASSES)[number], number> = {
  light: 25_000,
  medium: 45_000,
  heavy: 75_000,
};

/** Returns what is wrong with a value, or null if it is fine. */
type Check = (value: unknown) => string | null;

const show = (value: unknown) => (value === undefined ? 'nothing' : JSON.stringify(value));
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const whole =
  (min: number, max: number): Check =>
  (value) =>
    Number.isInteger(value) && (value as number) >= min && (value as number) <= max
      ? null
      : `must be a whole number from ${min} to ${max}, but is ${show(value)}`;

const oneOf =
  (options: readonly string[]): Check =>
  (value) =>
    options.includes(value as string) ? null : `must be one of ${options.join(', ')}, but is ${show(value)}`;

const id: Check = (value) =>
  typeof value === 'string' && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value)
    ? null
    : `must be lowercase words joined by hyphens, but is ${show(value)}`;

const name: Check = (value) =>
  typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= 40
    ? null
    : `must be 1 to 40 characters with no spaces at the ends, but is ${show(value)}`;

const text: Check = (value) =>
  typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= 300
    ? null
    : `must be 1 to 300 characters with no spaces at the ends, but is ${show(value)}`;

const idList: Check = (value) =>
  Array.isArray(value) && value.every((entry) => id(entry) === null)
    ? null
    : `must be a list of ids, but is ${show(value)}`;

const perLocation = (min: number, max: number) =>
  Object.fromEntries(LOCATIONS.map((location) => [location, whole(min, max)]));

type Shape = { [field: string]: Check | Shape };

const weaponShape: Record<keyof Weapon, Check | Shape> = {
  id,
  name,
  type: oneOf(WEAPON_TYPES),
  weight: whole(1, 50_000),
  space: whole(1, 20),
  heat: whole(0, 1_000),
  power: whole(0, 1_000),
  cost: whole(0, 100_000_000),
  damage: whole(1, 10_000),
  shots: whole(1, 20),
  accuracy: whole(5, 95),
  minRange: whole(0, 5_000),
  range: whole(1, 5_000),
  battle: {
    damage: whole(1, 1_000),
    shots: whole(1, 20),
    accuracy: whole(5, 95),
    minRange: whole(0, 40),
    range: whole(1, 40),
    actions: whole(1, 6),
    indirect: (value) => (typeof value === 'boolean' ? null : `must be true or false, but is ${show(value)}`),
  },
};

const systemShape: Record<keyof System, Check | Shape> = {
  id,
  name,
  weight: whole(1, 50_000),
  space: whole(1, 20),
  cooling: whole(0, 1_000),
  power: whole(0, 1_000),
  cost: whole(0, 100_000_000),
};

const chassisShape: Record<keyof Chassis, Check | Shape> = {
  id,
  name,
  weightClass: oneOf(WEIGHT_CLASSES),
  maxWeight: whole(1, 200_000),
  frameWeight: whole(1, 200_000),
  power: whole(1, 10_000),
  cooling: whole(1, 1_000),
  heatLimit: whole(10, 1_000),
  drive: whole(1, 100_000),
  cost: whole(0, 100_000_000),
  space: perLocation(0, 40),
  maxArmour: perLocation(1, 10_000),
  structure: perLocation(1, 10_000),
};

// The engine's own rules decide whether the enemy's build and orders are legal. Tests run those on every contract.
const contractShape: Record<keyof Contract, Check | Shape> = {
  id,
  name,
  brief: text,
  distance: whole(20, 999),
  weightLimit: whole(1, 200_000),
  enemy: {
    name,
    build: {
      chassis: id,
      armour: perLocation(0, 10_000),
      equipment: Object.fromEntries(LOCATIONS.map((location) => [location, idList])),
    },
    orders: {
      range: whole(1, 5_000),
      aim: oneOf(['any', 'torso', 'arms', 'legs']),
      heat: whole(1, 1_000),
      retreat: whole(0, 100),
    },
  },
};

function checkShape(value: Record<string, unknown>, shape: Shape, path: string): string[] {
  const problems: string[] = [];
  for (const [field, rule] of Object.entries(shape)) {
    const actual = value[field];
    if (typeof rule === 'function') {
      const problem = rule(actual);
      if (problem) problems.push(`${path}${field} ${problem}`);
    } else if (isRecord(actual)) {
      problems.push(...checkShape(actual, rule, `${path}${field}.`));
    } else {
      problems.push(`${path}${field} must be a group of values, but is ${show(actual)}`);
    }
  }
  for (const field of Object.keys(value)) {
    if (!Object.hasOwn(shape, field)) problems.push(`${path}${field} is not a known field`);
  }
  return problems;
}

function checkList(kind: string, list: unknown, shape: Shape, extra: (entry: Record<string, unknown>) => string[]) {
  if (!Array.isArray(list)) return [`${kind}: must be a list, but is ${show(list)}`];
  const problems: string[] = [];
  const seen = { id: new Set<string>(), name: new Set<string>() };
  list.forEach((entry: unknown, index) => {
    if (!isRecord(entry)) {
      problems.push(`${kind} entry ${index + 1}: must be a group of values, but is ${show(entry)}`);
      return;
    }
    const label = `${kind} ${typeof entry.id === 'string' ? `"${entry.id}"` : `entry ${index + 1}`}`;
    const found = checkShape(entry, shape, '');
    for (const field of ['id', 'name'] as const) {
      const value = entry[field];
      if (typeof value !== 'string') continue;
      // "Gun" and "gun" would look like the same item to a player.
      const key = value.toLowerCase();
      if (seen[field].has(key)) found.push(`${field} ${show(value)} is already used`);
      seen[field].add(key);
    }
    // Rules about how values relate only make sense once each value is valid.
    if (found.length === 0) found.push(...extra(entry));
    problems.push(...found.map((problem) => `${label}: ${problem}`));
  });
  return problems;
}

/** Returns every problem in a list of weapons. An empty result means they are all valid. */
export const checkWeapons = (list: unknown) => 
  checkList('weapon', list, weaponShape, ({ minRange, range }) =>
    (minRange as number) < (range as number)
      ? []
      : [`minRange ${show(minRange)} must be less than range ${show(range)}`],
  );

/** Returns every problem in a list of systems. An empty result means they are all valid. */
export const checkSystems = (list: unknown) =>
  checkList('system', list, systemShape, ({ cooling, power }) =>
    cooling === 0 && power === 0 ? ['it does nothing, because cooling and power are both 0'] : [],
  );

/** Returns every problem in a list of chassis. An empty result means they are all valid. */
export const checkChassis = (list: unknown) =>
  checkList('chassis', list, chassisShape, ({ frameWeight, maxWeight, weightClass }) => {
    const found: string[] = [];
    if ((frameWeight as number) >= (maxWeight as number)) {
      found.push(`frameWeight ${show(frameWeight)} must be less than maxWeight ${show(maxWeight)}`);
    }
    // The heaviest mech that still fits decides the class, so a "light" chassis can never outweigh a medium one.
    const fits = WEIGHT_CLASSES.find((name) => (maxWeight as number) <= CLASS_LIMITS[name]);
    if (fits !== weightClass) {
      found.push(`maxWeight ${show(maxWeight)} is ${fits ? `a ${fits} mech` : 'too heavy for any class'}, not ${show(weightClass)}`);
    }
    return found;
  });

/** Returns every problem in a list of contracts. An empty result means they are all valid. */
export const checkContracts = (list: unknown) => checkList('contract', list, contractShape, () => []);

/** Weapons and systems are fitted to a mech by id, so an id must not mean one of each. */
export function checkSharedIds(weapons: unknown, systems: unknown): string[] {
  const ids = (list: unknown) => (Array.isArray(list) ? list.filter(isRecord).map((entry) => entry.id) : []);
  const taken = new Set(ids(weapons));
  return ids(systems)
    .filter((entry) => taken.has(entry))
    .map((entry) => `system ${show(entry)}: id ${show(entry)} is already used by a weapon`);
}

/** A battle on offer: where it is fought and who is waiting. */
export interface Mission {
  id: string;
  name: string;
  field: string;
  brief: string;
  /** The most a squad's chassis may weigh together, in kilograms. */
  weightLimit: number;
  enemy: readonly {
    name: string;
    build: { chassis: string; armour: Record<Location, number>; equipment: Record<Location, readonly string[]> };
  }[];
}

const entrantShape: Shape = {
  name,
  build: {
    chassis: id,
    armour: perLocation(0, 10_000),
    equipment: Object.fromEntries(LOCATIONS.map((location) => [location, idList])),
  },
};

// The engine decides whether each build and field is legal. Tests start every mission to prove it.
const missionShape: Record<keyof Mission, Check | Shape> = {
  id,
  name,
  field: id,
  brief: text,
  weightLimit: whole(1, 1_000_000),
  enemy: (value) => {
    if (!Array.isArray(value) || value.length === 0) return `must be a list of mechs, but is ${show(value)}`;
    const found = value.flatMap((entry: unknown, index) =>
      isRecord(entry) ? checkShape(entry, entrantShape, `${index + 1} `) : [`${index + 1} must be a group of values`],
    );
    return found.length > 0 ? `has problems: ${found.join('; ')}` : null;
  },
};

/** Returns every problem in a list of missions. An empty result means they are all valid. */
export const checkMissions = (list: unknown) => checkList('mission', list, missionShape, () => []);
