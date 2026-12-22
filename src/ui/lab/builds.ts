import { chassis, systems, weapons } from '../../content';
import { LOCATIONS, type Chassis, type Location } from '../../content/schema';
import type { Build } from '../../engine/build';

export const catalogue = { chassis, systems, weapons };

export const findChassis = (id: string): Chassis => {
  const found = chassis.find((entry) => entry.id === id);
  if (!found) throw new Error(`There is no chassis called "${id}"`);
  return found;
};

const none: Record<Location, readonly string[]> = { head: [], torso: [], leftArm: [], rightArm: [], legs: [] };

/** A workable but unremarkable mech for each chassis. There is plenty to improve. */
const STARTING_EQUIPMENT: Record<string, Partial<Record<Location, readonly string[]>>> = {
  tinker: { torso: ['cutter', 'heat-sink'], leftArm: ['rocket-rack'], rightArm: ['cutter'] },
  drover: { torso: ['slug-cannon', 'heat-sink', 'heat-sink'], leftArm: ['cutter', 'cutter'], rightArm: ['rocket-rack'] },
  millstone: {
    torso: ['slug-cannon', 'mortar', 'heat-sink', 'heat-sink'],
    leftArm: ['cutter', 'cutter'],
    rightArm: ['rocket-rack', 'heat-sink'],
  },
};

export function startingBuild(id: string): Build {
  const { maxArmour } = findChassis(id);
  const armour = Object.fromEntries(
    LOCATIONS.map((location) => [location, Math.floor((maxArmour[location] * 6) / 10)]),
  ) as Build['armour'];
  return { chassis: id, armour, equipment: { ...none, ...STARTING_EQUIPMENT[id] } };
}
