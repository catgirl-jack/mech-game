import { LOCATIONS, type Location } from '../content/schema';
import type { Random } from './random';

/** Where a hit lands, out of 100, when the shooter is not aiming at anything in particular. */
export const HIT_TABLE: Record<Location, number> = { head: 4, torso: 38, leftArm: 16, rightArm: 16, legs: 26 };

/** What a pilot can aim for. Anything but "any" is harder to hit, but half the hits land where intended. */
export const AIMS = {
  any: [],
  torso: ['torso'],
  arms: ['leftArm', 'rightArm'],
  legs: ['legs'],
} as const satisfies Record<string, readonly Location[]>;
export type Aim = keyof typeof AIMS;

export const AIM_PENALTY = 12;
/** The share of hits, as a percentage, that land where the pilot aimed. The rest use the normal table. */
export const AIM_SHARE = 50;
export const STILL_BONUS = 25;
export const HOT_PENALTY = 10;
export const MIN_CHANCE = 5;
export const MAX_CHANCE = 95;

/** Picks where a hit lands. */
export function hitLocation(dice: Random, aim: Aim): Location {
  const aimed: readonly Location[] = AIMS[aim];
  if (aimed.length > 0 && dice.chance(AIM_SHARE)) return aimed[dice.int(0, aimed.length - 1)] as Location;

  let roll = dice.int(1, 100);
  for (const location of LOCATIONS) {
    roll -= HIT_TABLE[location];
    if (roll <= 0) return location;
  }
  throw new Error('The hit table must add up to 100');
}
