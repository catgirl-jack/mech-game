import { LOCATIONS, type Location, type Weapon } from '../../content/schema';
import { AIMS, AIM_PENALTY, AIM_SHARE, HIT_TABLE, HOT_PENALTY, MAX_CHANCE, MIN_CHANCE, STILL_BONUS, type Aim } from '../hit';
import { isHot } from '../heat';
import { total, type Stat, type StatPart } from '../stat';
import { standingHeight, type Point } from './field';
import { canSee, coverFrom, distance, middle, type Cover } from './sight';
import { sideOf, type Battle, type Mech } from './state';

export const FAR_PENALTY = 20;
export const CLOSE_PENALTY = 30;
export const HEIGHT_BONUS = 10;
export const HEIGHT_STEP = 10;
export const SIDE_BONUS = 8;
export const REAR_BONUS = 18;
export const BLIND_PENALTY = 20;
export const MAX_DODGE = 15;
export const SIZE_CHANGE = { light: -15, medium: 0, heavy: 15 } as const;

/** Eight directions, clockwise on the map, starting with +x. */
export const DIRECTIONS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
];

/** The direction from one mech to another, to the nearest eighth of a turn. */
export function directionTo(from: Pick<Mech, 'at' | 'size'>, to: Pick<Mech, 'at' | 'size'>): number {
  const [p, q] = [middle(from), middle(to)];
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const straight = (a: number, b: number) => Math.abs(a) * 5 > Math.abs(b) * 12;
  const x = straight(dy, dx) ? 0 : Math.sign(dx);
  const y = straight(dx, dy) ? 0 : Math.sign(dy);
  return Math.max(0, DIRECTIONS.findIndex((direction) => direction.x === x && direction.y === y));
}

export type Arc = 'front' | 'side' | 'rear';

/** Which side of the target faces the shooter. */
export function arcOf(target: Mech, shooter: Mech): Arc {
  const facing = DIRECTIONS[target.facing] as Point;
  const [p, q] = [middle(target), middle(shooter)];
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const ahead = facing.x * dx + facing.y * dy;
  const across = Math.abs(facing.x * dy - facing.y * dx);
  if (across > Math.abs(ahead)) return 'side';
  return ahead > 0 ? 'front' : 'rear';
}

export interface Prospect {
  /** The chance for each shot to hit. */
  chance: Stat;
  cover: Cover;
  arc: Arc;
  range: number;
  shots: number;
  /** Damage each hit does. */
  damage: number;
  /** Average damage from firing once, in hundredths, so that it stays a whole number. */
  average: number;
  /** Where a hit lands, as whole percentages. Parts already gone pass their share to the torso. */
  lands: Readonly<Record<Location, number>>;
}

export type Refusal = 'too far' | 'no clear line';

/** Where hits land for an aim, out of 100. */
export function landing(target: Mech, aim: Aim): Record<Location, number> {
  const lands = Object.fromEntries(LOCATIONS.map((location) => [location, 0])) as Record<Location, number>;
  const aimed: readonly Location[] = AIMS[aim];
  const add = (location: Location, share: number) => {
    lands[target.condition.structure[location] > 0 ? location : 'torso'] += share;
  };
  for (const location of LOCATIONS) add(location, aimed.length > 0 ? (HIT_TABLE[location] * (100 - AIM_SHARE)) / 100 : HIT_TABLE[location]);
  for (const location of aimed) add(location, AIM_SHARE / aimed.length);
  return lands;
}

/** Everything a player should know before firing. Returns the reason instead if the shot cannot be taken. */
export function prospect(battle: Battle, shooter: Mech, target: Mech, weapon: Weapon, aim: Aim): Prospect | Refusal {
  const { field } = battle;
  const { accuracy, range: reach, minRange, shots, damage, indirect } = weapon;
  const range = distance(shooter, target);
  if (range > reach) return 'too far';
  const seen = canSee(field, shooter, target);
  // An indirect weapon still needs somebody on its side to see the target.
  if (!seen && !(indirect && sideOf(battle, shooter.side).some((friend) => canSee(field, friend, target)))) {
    return 'no clear line';
  }

  const parts: StatPart[] = [{ label: `${weapon.name} accuracy`, value: accuracy }];
  const add = (label: string, value: number, working?: string) => {
    if (value !== 0) parts.push({ label, value, ...(working ? { working } : {}) });
  };
  // Accuracy is full to half the weapon's reach, then falls steadily.
  add('Long range', -Math.floor((FAR_PENALTY * Math.max(0, 2 * range - reach)) / reach), `${range} of ${reach} tiles`);
  if (range < minRange) add('Too close', -CLOSE_PENALTY, `under ${minRange} tiles`);

  const cover: Cover = indirect ? { hidden: 0, behind: null } : coverFrom(field, shooter, target);
  add('Cover', -cover.hidden, `${cover.behind} hides ${cover.hidden}%`);
  if (!seen) add('Fired blind', -BLIND_PENALTY, 'a teammate can see the target');

  const climb = (standingHeight(field, shooter.at, shooter.size) ?? 0) - (standingHeight(field, target.at, target.size) ?? 0);
  if (climb >= HEIGHT_STEP) add('High ground', HEIGHT_BONUS, `${climb} feet above`);

  const arc = arcOf(target, shooter);
  if (arc !== 'front') add(arc === 'side' ? 'From the side' : 'From behind', arc === 'side' ? SIDE_BONUS : REAR_BONUS);
  add(target.sizeClass === 'light' ? 'Small target' : 'Large target', SIZE_CHANGE[target.sizeClass]);
  if (target.shutDown) add('Target shut down', STILL_BONUS);
  else if (target.moved > 0) add('Target moved', -Math.min(MAX_DODGE, Math.floor((3 * target.moved) / 2)), `${target.moved} tiles`);
  if (aim !== 'any') add('Aimed shot', -AIM_PENALTY);
  if (isHot(shooter.heat, shooter.stats.heatLimit)) add('Running hot', -HOT_PENALTY);

  const { value } = total('', '', parts);
  if (value < MIN_CHANCE) add(`Never below ${MIN_CHANCE}%`, MIN_CHANCE - value);
  if (value > MAX_CHANCE) add(`Never above ${MAX_CHANCE}%`, MAX_CHANCE - value);
  const chance = total('Chance to hit', '%', parts);
  return { chance, cover, arc, range, shots, damage, average: chance.value * shots * damage, lands: landing(target, aim) };
}
