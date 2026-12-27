/**
 * The ground a battle is fought on: a grid of tiles, each 10 feet across. Heights are in whole feet.
 *
 * A mech's position is the tile at its lowest x and y. A large mech also covers the next tile in each direction.
 */
export interface Point {
  x: number;
  y: number;
}

export type Ground = 'road' | 'green' | 'water' | 'deck';

export interface Tile {
  ground: Ground;
  /** How high the ground is. */
  height: number;
  /** Something standing on the tile, such as a car or a house. Nothing can walk through it. */
  obstacle: { kind: string; height: number } | null;
}

export interface Field {
  id: string;
  name: string;
  brief: string;
  width: number;
  depth: number;
  /** Row by row, so tile (x, y) is at y × width + x. */
  tiles: readonly Tile[];
  starts: { player: readonly Point[]; enemy: readonly Point[] };
}

/** The most a mech can climb or drop in one step. */
export const MAX_CLIMB = 5;
export const MAX_DROP = 10;
export const FEET_PER_LEVEL = 5;

const GROUNDS: Record<string, Ground> = { '.': 'road', ',': 'green', '~': 'water', '=': 'deck' };
/** What each letter in a map stands for. */
export const OBSTACLES: Record<string, { kind: string; height: number }> = {
  T: { kind: 'tower', height: 40 },
  H: { kind: 'house', height: 20 },
  R: { kind: 'ruin', height: 10 },
  K: { kind: 'container', height: 9 },
  C: { kind: 'car', height: 5 },
  W: { kind: 'wall', height: 4 },
};

export interface FieldPlan {
  id: string;
  name: string;
  brief: string;
  /** One letter for each tile. An obstacle's letter means road under it. */
  tiles: readonly string[];
  /** Ground height for each tile, in steps of 5 feet. */
  heights: readonly string[];
  starts: { player: readonly Point[]; enemy: readonly Point[] };
}

/** Builds a field from its drawing. Throws with a clear message if the drawing is wrong. */
export function readField(plan: FieldPlan): Field {
  const fail = (problem: string): never => {
    throw new Error(`Field "${plan.id}": ${problem}`);
  };
  const depth = plan.tiles.length;
  const width = plan.tiles[0]?.length ?? 0;
  if (width === 0 || width > 40 || depth > 40) fail('it must be 1 to 40 tiles each way');
  if (plan.heights.length !== depth) fail('it needs one row of heights for each row of tiles');
  const tiles = plan.tiles.flatMap((row, y) => {
    const heights = plan.heights[y] ?? '';
    if (row.length !== width || heights.length !== width) fail(`row ${y} is not ${width} tiles long`);
    return [...row].map((letter, x): Tile => {
      const obstacle = OBSTACLES[letter] ?? null;
      const ground = obstacle ? 'road' : (GROUNDS[letter] ?? fail(`"${letter}" at ${x},${y} means nothing`));
      const level = heights[x] ?? '';
      if (!/^\d$/.test(level)) fail(`the height at ${x},${y} must be a digit`);
      return { ground, height: Number(level) * FEET_PER_LEVEL, obstacle };
    });
  });
  const { id, name, brief, starts } = plan;
  return { id, name, brief, width, depth, tiles, starts };
}

export const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function tileAt(field: Field, x: number, y: number): Tile | null {
  if (x < 0 || y < 0 || x >= field.width || y >= field.depth) return null;
  return field.tiles[y * field.width + x] ?? null;
}

/** Every tile a mech covers. */
export function covered(at: Point, size: number): Point[] {
  const points: Point[] = [];
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) points.push({ x: at.x + x, y: at.y + y });
  return points;
}

export const overlaps = (a: Point, sizeA: number, b: Point, sizeB: number) =>
  a.x < b.x + sizeB && b.x < a.x + sizeA && a.y < b.y + sizeB && b.y < a.y + sizeA;

/** The ground height a mech stands at, or null if it does not fit there. */
export function standingHeight(field: Field, at: Point, size: number): number | null {
  let low = Infinity;
  let high = -Infinity;
  for (const { x, y } of covered(at, size)) {
    const tile = tileAt(field, x, y);
    if (!tile || tile.obstacle) return null;
    low = Math.min(low, tile.height);
    high = Math.max(high, tile.height);
  }
  // A big mech can stand across a small step, but not half on a ledge.
  return high - low <= MAX_CLIMB ? high : null;
}

export const isWading = (field: Field, at: Point, size: number) =>
  covered(at, size).some(({ x, y }) => tileAt(field, x, y)?.ground === 'water');

export interface Occupant {
  at: Point;
  size: number;
}

export interface Reach {
  at: Point;
  /** Movement spent to get here. A plain step costs 1. */
  cost: number;
  /** Every tile walked through, ending here. */
  path: readonly Point[];
}

const STEPS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

export const CLIMB_COST = 1;
export const WADE_COST = 1;

/**
 * Everywhere a mech can walk with the movement it has, by the cheapest path. Other mechs block the way.
 * Ties always go to the path found first, so the same situation always gives the same paths.
 */
export function reachable(field: Field, from: Occupant, others: readonly Occupant[], movement: number): Reach[] {
  const { size } = from;
  const key = ({ x, y }: Point) => y * field.width + x;
  const best = new Map<number, Reach>([[key(from.at), { at: from.at, cost: 0, path: [] }]]);
  const waiting: Point[][] = [[from.at]];
  for (let cost = 0; cost <= movement; cost += 1) {
    for (const at of waiting[cost] ?? []) {
      const here = best.get(key(at)) as Reach;
      if (here.cost !== cost) continue;
      const height = standingHeight(field, at, size) ?? 0;
      for (const step of STEPS) {
        const next = { x: at.x + step.x, y: at.y + step.y };
        const nextHeight = standingHeight(field, next, size);
        if (nextHeight === null || nextHeight - height > MAX_CLIMB || height - nextHeight > MAX_DROP) continue;
        if (others.some((other) => overlaps(next, size, other.at, other.size))) continue;
        const total =
          cost + 1 + (nextHeight > height ? CLIMB_COST : 0) + (isWading(field, next, size) ? WADE_COST : 0);
        if (total > movement || (best.get(key(next))?.cost ?? Infinity) <= total) continue;
        best.set(key(next), { at: next, cost: total, path: [...here.path, next] });
        (waiting[total] ??= []).push(next);
      }
    }
  }
  best.delete(key(from.at));
  return [...best.values()];
}
