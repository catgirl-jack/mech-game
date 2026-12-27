import { covered, standingHeight, tileAt, type Field, type Occupant, type Point } from './field';

/** Mech heights in feet, by the tiles they are drawn at. Small mechs duck behind cover, so they hide better. */
export const SIZES = {
  light: { letter: 'S', tiles: 1, height: 12, ducked: 6 },
  medium: { letter: 'M', tiles: 1, height: 18, ducked: 18 },
  heavy: { letter: 'L', tiles: 2, height: 32, ducked: 32 },
} as const;
export type SizeClass = keyof typeof SIZES;

export interface Body extends Occupant {
  sizeClass: SizeClass;
}

/** The middle of a mech, in half tiles, so that it is a whole number for both sizes. */
export const middle = ({ at, size }: Occupant): Point => ({ x: 2 * at.x + size, y: 2 * at.y + size });

/** Distance between the middles of two mechs, to the nearest tile. */
export function distance(a: Occupant, b: Occupant): number {
  const [p, q] = [middle(a), middle(b)];
  return Math.max(1, Math.round(Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2) / 2));
}

interface Crossing {
  tile: Point;
  kind: string | null;
  /** The top of whatever is there, in feet above the lowest ground. */
  top: number;
  /** How far along the line it stands, as a fraction. */
  along: number;
  of: number;
}

/** Every tile that the line between two mechs passes through, apart from the tiles they stand on. */
function crossings(field: Field, from: Occupant, to: Occupant): Crossing[] {
  const [p, q] = [middle(from), middle(to)];
  const [dx, dy] = [q.x - p.x, q.y - p.y];
  const of = dx * dx + dy * dy;
  const own = [...covered(from.at, from.size), ...covered(to.at, to.size)];
  const found: Crossing[] = [];
  const [left, right] = [Math.min(p.x, q.x), Math.max(p.x, q.x)].map((v) => Math.floor(v / 2)) as [number, number];
  const [top, bottom] = [Math.min(p.y, q.y), Math.max(p.y, q.y)].map((v) => Math.floor(v / 2)) as [number, number];
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const tile = tileAt(field, x, y);
      if (!tile || own.some((point) => point.x === x && point.y === y)) continue;
      // The line crosses a tile when the tile's corners are not all on one side of it.
      const sides = [0, 2].flatMap((cx) => [0, 2].map((cy) => dx * (2 * y + cy - p.y) - dy * (2 * x + cx - p.x)));
      if (Math.min(...sides) >= 0 || Math.max(...sides) <= 0) continue;
      const along = dx * (2 * x + 1 - p.x) + dy * (2 * y + 1 - p.y);
      if (along <= 0 || along >= of) continue;
      found.push({ tile: { x, y }, kind: tile.obstacle?.kind ?? null, top: tile.height + (tile.obstacle?.height ?? 0), along, of });
    }
  }
  return found;
}

export interface Cover {
  /** How much of the target is hidden, as a percentage. */
  hidden: number;
  /** What hides it, such as "car". High ground counts as "ledge". */
  behind: string | null;
}

/** However well hidden, some of a mech always shows. */
export const MAX_HIDDEN = 60;

/**
 * Whether two mechs can see each other. It draws a line between their tops, so it always works both ways:
 * if they can shoot you, you can shoot them.
 */
export function canSee(field: Field, a: Body, b: Body): boolean {
  const eyeA = (standingHeight(field, a.at, a.size) ?? 0) + SIZES[a.sizeClass].height;
  const eyeB = (standingHeight(field, b.at, b.size) ?? 0) + SIZES[b.sizeClass].height;
  return crossings(field, a, b).every(({ top, along, of }) => top * of <= eyeA * (of - along) + eyeB * along);
}

/** How much of the target is hidden from the shooter by whatever stands between them. */
export function coverFrom(field: Field, shooter: Body, target: Body): Cover {
  const eye = (standingHeight(field, shooter.at, shooter.size) ?? 0) + SIZES[shooter.sizeClass].height;
  const feet = standingHeight(field, target.at, target.size) ?? 0;
  const tall = SIZES[target.sizeClass].ducked;
  let best: Cover = { hidden: 0, behind: null };
  for (const { top, along, of, kind } of crossings(field, shooter, target)) {
    // Follow the line from the shooter's eye over the top of this, to where it reaches the target.
    const reaches = eye + Math.floor(((top - eye) * of) / along);
    const hidden = Math.min(MAX_HIDDEN, Math.max(0, Math.floor(((reaches - feet) * 100) / tall)));
    if (hidden > best.hidden) best = { hidden, behind: kind ?? 'ledge' };
  }
  return best;
}
