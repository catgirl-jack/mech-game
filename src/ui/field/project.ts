import type { Field, Point } from '../../engine/battle/field';

/** The size of the drawn scene, in art pixels. The pictures are made at this size by `art/build.py`. */
export const WIDTH = 960;
export const HEIGHT = 600;
/** Art pixels for each unit of the model world, feet for each unit, and the width of a tile. */
export const SCALE = 101.8234;
export const FEET = 29.4;
export const TILE = 10 / FEET;
const RAISE = 0.363;

/** How many quarter turns the view has made, from 0 to 3. */
export type Turn = 0 | 1 | 2 | 3;

export interface Spot {
  x: number;
  y: number;
  z: number;
}

/** From tiles and feet to the model world, whose middle is the middle of the field. */
export const toWorld = (field: Field, x: number, y: number, feet: number): Spot => ({
  x: (x - field.width / 2) * TILE,
  y: (y - field.depth / 2) * TILE,
  z: feet / FEET,
});

/** Turns the world to match the view. */
export function toView({ x, y, z }: Spot, turn: Turn): Spot {
  let spot = { x, y };
  for (let i = 0; i < turn; i += 1) spot = { x: spot.y, y: -spot.x };
  return { ...spot, z };
}

/** Where a spot in the view lands on the scene, and how far away it is. */
export const toScene = ({ x, y, z }: Spot) => ({
  x: (x - y) * Math.SQRT1_2 * SCALE + WIDTH / 2,
  y: HEIGHT / 2 - (-0.353553 * (x + y) + 0.866025 * z - RAISE) * SCALE,
  depth: -0.612372 * (x + y) - 0.5 * z + 30,
});

export const project = (field: Field, x: number, y: number, feet: number, turn: Turn) =>
  toScene(toView(toWorld(field, x, y, feet), turn));

/** The tile drawn at a point of the scene, or null. Obstacles count at their full height, so they block what is behind. */
export function tileUnder(field: Field, sceneX: number, sceneY: number, turn: Turn): Point | null {
  let found: (Point & { depth: number }) | null = null;
  for (let y = 0; y < field.depth; y += 1) {
    for (let x = 0; x < field.width; x += 1) {
      const tile = field.tiles[y * field.width + x];
      if (!tile) continue;
      const centre = project(field, x + 0.5, y + 0.5, tile.height + (tile.obstacle?.height ?? 0), turn);
      // A tile is a diamond twice as wide as it is tall.
      const away = Math.abs(sceneX - centre.x) / 24 + Math.abs(sceneY - centre.y) / 12;
      if (away <= 1 && (!found || centre.depth < found.depth)) found = { x, y, depth: centre.depth };
    }
  }
  return found && { x: found.x, y: found.y };
}
