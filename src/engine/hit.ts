import { LOCATIONS, type Location, type Weapon } from '../content/schema';
import type { Random } from './random';
import { total, type Stat, type StatPart } from './stat';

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
export const FAR_PENALTY = 30;
export const CLOSE_PENALTY = 40;
export const METRES_PER_DODGE = 10;
export const MAX_DODGE = 25;
export const STILL_BONUS = 25;
export const HOT_PENALTY = 10;
export const MIN_CHANCE = 5;
export const MAX_CHANCE = 95;

export interface Shot {
  weapon: Weapon;
  distance: number;
  aim: Aim;
  /** How far the target can move this round, in metres. */
  targetSpeed: number;
  /** The target has shut down and cannot dodge. */
  targetShutDown: boolean;
  /** The shooter is running hot. */
  hot: boolean;
}

/** The chance for each shot to hit, with everything that changed it. Returns null when out of range. */
export function hitChance({ weapon, distance, aim, targetSpeed, targetShutDown, hot }: Shot): Stat | null {
  if (distance > weapon.range) return null;

  const parts: StatPart[] = [{ label: `${weapon.name} accuracy`, value: weapon.accuracy }];
  const add = (label: string, value: number, working?: string) => {
    if (value !== 0) parts.push({ label, value, ...(working ? { working } : {}) });
  };

  // Accuracy is full to half the weapon's range, then falls steadily to its furthest reach.
  const beyond = Math.max(0, 2 * distance - weapon.range);
  add('Long range', -Math.floor((FAR_PENALTY * beyond) / weapon.range), `${distance} m of ${weapon.range} m`);
  if (distance < weapon.minRange) add('Too close', -CLOSE_PENALTY, `under ${weapon.minRange} m`);
  if (targetShutDown) add('Target shut down', STILL_BONUS);
  else {
    const dodge = Math.min(MAX_DODGE, Math.floor(targetSpeed / METRES_PER_DODGE));
    add('Target moving', -dodge, `${targetSpeed} m a round`);
  }
  if (aim !== 'any') add('Aimed shot', -AIM_PENALTY);
  if (hot) add('Running hot', -HOT_PENALTY);

  const { value } = total('', '', parts);
  if (value < MIN_CHANCE) add(`Never below ${MIN_CHANCE}%`, MIN_CHANCE - value);
  if (value > MAX_CHANCE) add(`Never above ${MAX_CHANCE}%`, MAX_CHANCE - value);
  return total('Chance to hit', '%', parts);
}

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
