import type { Chassis, Location } from '../content/schema';
import type { Build } from './build';
import type { Random } from './random';

/** The chance that a hit past the armour also breaks a piece of equipment there. */
export const BREAK_CHANCE = 30;

/** What is left of a mech. */
export interface Condition {
  armour: Readonly<Record<Location, number>>;
  structure: Readonly<Record<Location, number>>;
  /** Working equipment, by id. */
  equipment: Readonly<Record<Location, readonly string[]>>;
}

/** One location taking damage. A single hit can cause two of these, if it breaks through to the torso. */
export interface Impact {
  location: Location;
  armourLost: number;
  structureLost: number;
  /** This hit finished off the location. */
  destroyed: boolean;
  /** Equipment broken by this hit, by id. */
  broken: readonly string[];
}

export const startingCondition = (build: Build, chassis: Chassis): Condition => ({
  armour: build.armour,
  structure: chassis.structure,
  equipment: build.equipment,
});

/** A mech is out of the fight if it loses its torso, or its head and so its pilot. */
export const isDestroyed = ({ structure }: Condition) => structure.torso === 0 || structure.head === 0;

/**
 * Applies one hit. Armour takes the damage first, then structure. Damage left over from an arm or the legs
 * carries on into the torso, and so does any hit on a location that is already gone.
 */
export function applyHit(condition: Condition, target: Location, damage: number, dice: Random) {
  if (!Number.isSafeInteger(damage) || damage < 1) throw new RangeError(`Damage must be 1 or more, but is ${damage}`);

  const impacts: Impact[] = [];
  let current = condition;
  let left = damage;
  let location = current.structure[target] === 0 ? 'torso' : target;

  while (left > 0 && current.structure[location] > 0) {
    const armourLost = Math.min(current.armour[location], left);
    const structureLost = Math.min(current.structure[location], left - armourLost);
    left -= armourLost + structureLost;

    const structure = current.structure[location] - structureLost;
    const equipment = current.equipment[location];
    let broken: readonly string[] = [];
    let working = equipment;
    if (structure === 0) {
      broken = equipment;
      working = [];
    } else if (structureLost > 0 && equipment.length > 0 && dice.chance(BREAK_CHANCE)) {
      const index = dice.int(0, equipment.length - 1);
      broken = equipment.slice(index, index + 1);
      working = equipment.filter((_, position) => position !== index);
    }

    current = {
      armour: { ...current.armour, [location]: current.armour[location] - armourLost },
      structure: { ...current.structure, [location]: structure },
      equipment: { ...current.equipment, [location]: working },
    };
    impacts.push({ location, armourLost, structureLost, destroyed: structure === 0, broken });
    if (location === 'torso' || location === 'head') break;
    location = 'torso';
  }
  return { condition: current, impacts };
}
