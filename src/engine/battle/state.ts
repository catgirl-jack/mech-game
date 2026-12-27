import type { Location, Weapon } from '../../content/schema';
import type { Build, Catalogue } from '../build';
import type { Condition } from '../damage';
import type { Aim } from '../hit';
import type { Field, Point } from './field';
import type { SizeClass } from './sight';

export type Side = 'player' | 'enemy';
export const otherSide = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');

/** Action points each mech gets at the start of its side's turn. */
export const ACTIONS = 6;
/** Heat that one action point of venting removes. */
export const VENT = 5;
/** Extra cooling at the end of a turn spent in water. */
export const WATER_COOLING = 4;
/** A battle this long is a draw. */
export const MAX_ROUNDS = 30;
/** Speed is in metres a round. This much of it lets one action point carry a mech one tile. */
export const SPEED_PER_TILE = 45;

export interface Slot {
  location: Location;
  /** Its place in the list of working equipment there. */
  index: number;
}

export interface Mech {
  id: string;
  name: string;
  side: Side;
  build: Build;
  sizeClass: SizeClass;
  size: number;
  at: Point;
  /** One of the eight directions. */
  facing: number;
  condition: Condition;
  heat: number;
  shutDown: boolean;
  actions: number;
  /** Tiles walked since the start of its own last turn. It makes the mech harder to hit. */
  moved: number;
  /** Weapons already fired this turn, by slot. */
  fired: readonly string[];
  stats: { heatLimit: number; cooling: number; /** Tiles for each action point. */ stride: number };
}

export interface Battle {
  field: Field;
  catalogue: Catalogue;
  seed: number;
  round: number;
  turn: Side;
  mechs: readonly Mech[];
  /** Attacks made so far. Each one has its own dice, so moving first never changes a roll. */
  attacks: number;
  winner: Side | 'draw' | null;
}

export type Order =
  | { type: 'move'; mech: string; to: Point }
  | { type: 'fire'; mech: string; target: string; slot: Slot; aim: Aim }
  | { type: 'vent'; mech: string }
  | { type: 'end' };

/** Weapons still working on a mech, with where each one is. */
export interface Mounted {
  slot: Slot;
  key: string;
  weapon: Weapon;
}

export function mounted(mech: Mech, catalogue: Catalogue): Mounted[] {
  return (Object.keys(mech.condition.equipment) as Location[]).flatMap((location) =>
    mech.condition.equipment[location].flatMap((id, index) => {
      const weapon = catalogue.weapons.find((entry) => entry.id === id);
      return weapon ? [{ slot: { location, index }, key: `${location} ${index}`, weapon }] : [];
    }),
  );
}

export const isOut = ({ condition: { structure } }: Mech) => structure.torso === 0 || structure.head === 0;
export const standing = (battle: Battle) => battle.mechs.filter((mech) => !isOut(mech));
export const sideOf = (battle: Battle, side: Side) => standing(battle).filter((mech) => mech.side === side);
export const findMech = (battle: Battle, id: string) => battle.mechs.find((mech) => mech.id === id);
