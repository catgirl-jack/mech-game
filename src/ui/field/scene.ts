import type { Field, Point } from '../../engine/battle/field';
import { SIZES, type SizeClass } from '../../engine/battle/sight';
import { blank, picture, program, target } from './gl';
import { FEET, HEIGHT, project, toView, toWorld, WIDTH, type Spot, type Turn } from './project';
import * as shaders from './shaders';

const LAYER_NAMES = ['colour', 'normal', 'depth', 'material'] as const;
type Layers = Record<(typeof LAYER_NAMES)[number], WebGLTexture>;

/** Each frame in a mech's sheet, and how far its feet are from the bottom. These match `art/build.py`. */
const CELLS: Record<SizeClass, { width: number; height: number; foot: number }> = {
  light: { width: 72, height: 80, foot: 18 },
  medium: { width: 96, height: 112, foot: 24 },
  heavy: { width: 176, height: 160, foot: 36 },
};
export const WALK_FRAMES = 6;
const WRECK_FRAME = 7;

/** A mech as it is drawn. Its place can be between tiles while it walks. */
export interface Figure {
  id: string;
  side: 'player' | 'enemy';
  sizeClass: SizeClass;
  /** The middle of the mech, in tiles. */
  x: number;
  y: number;
  feet: number;
  facing: number;
  /** 0 stands still, 1 to 6 walk. */
  frame: number;
  wreck: boolean;
  /** Parts that are gone, by number: head 1, torso 2, left arm 3, right arm 4, legs 5. */
  burnt: readonly number[];
  flash: number;
  /** Art pixels it is pushed back by firing. */
  kick: number;
}

export interface Mark {
  /** 1 and 2 near and far moves, 3 the path, 4 a target, 7 the pointer. */
  ink: number;
  fill: number;
  tiles: readonly Point[];
}

export interface Lamp {
  at: Spot;
  colour: readonly [number, number, number];
  reach: number;
}

export interface Dot {
  x: number;
  y: number;
  size: number;
  colour: readonly [number, number, number];
  alpha: number;
}

/** Everything the scene needs to draw one moment. */
export interface Moment {
  figures: readonly Figure[];
  marks: readonly Mark[];
  /** Lights that come and go, such as gunfire. */
  flashes: readonly Lamp[];
  dots: readonly Dot[];
  chosen: string | null;
  target: string | null;
  turn: Turn;
  night: boolean;
  time: number;
}

export interface View {
  /** Screen pixels for each art pixel. Always a whole number. */
  zoom: number;
  /** The scene position at the top left of the screen. */
  left: number;
  top: number;
}

/** Nothing, near move, far move, path, target, enemy, friend, pointer. */
const INKS = [0, 0, 0, 0.1, 0.72, 0.72, 0.62, 0.62, 0.2, 1, 0.92, 0.7, 1, 0.09, 0.07, 1, 0.16, 0.12, 0.2, 0.85, 0.9, 1, 1, 1];

export class Scene {
  private readonly gl: WebGL2RenderingContext;
  private readonly programs;
  private readonly layers: Layers;
  private readonly buffers;
  private readonly lit;
  private readonly hidden;
  private readonly scene;
  private readonly marks;
  private readonly dots;
  private readonly empty;
  private readonly fields = new Map<Turn, Layers>();
  private readonly mechs = new Map<string, Layers>();
  private tops: WebGLTexture | null = null;
  private lamps: Lamp[] = [];

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly field: Field,
    private readonly base: string,
  ) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2');
    this.gl = gl;
    const full = (source: string) => program(gl, shaders.FULL_SCREEN, source);
    this.programs = {
      field: full(shaders.FIELD),
      mech: program(gl, shaders.MECH_VERTEX, shaders.MECH),
      hidden: program(gl, shaders.MECH_VERTEX, shaders.HIDDEN),
      light: full(shaders.LIGHT),
      compose: full(shaders.COMPOSE),
      dots: program(gl, shaders.DOTS_VERTEX, shaders.DOTS),
      show: full(shaders.SHOW),
    };
    const layer = () => blank(gl, WIDTH, HEIGHT);
    this.layers = { colour: layer(), normal: layer(), depth: layer(), material: layer() };
    this.lit = layer();
    this.hidden = layer();
    this.scene = layer();
    this.buffers = {
      layers: target(gl, Object.values(this.layers), [WIDTH, HEIGHT]),
      lit: target(gl, [this.lit]),
      hidden: target(gl, [this.hidden]),
      scene: target(gl, [this.scene]),
    };
    this.marks = blank(gl, field.width, field.depth);
    this.empty = gl.createVertexArray();
    const store = gl.createBuffer();
    this.dots = { array: gl.createVertexArray(), store };
    gl.bindVertexArray(this.dots.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, store);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
  }

  /** Loads what the first picture needs. The other three sides of the field load when the view turns. */
  static async load(canvas: HTMLCanvasElement, field: Field, mechs: readonly Pick<Figure, 'side' | 'sizeClass'>[], base: string) {
    const scene = new Scene(canvas, field, base);
    const place = `${base}art/fields/${field.id}/`;
    const lamps = fetch(`${place}lamps.json`).then((answer) => {
      if (!answer.ok) throw new Error('The lights did not load');
      return answer.json() as Promise<number[][]>;
    });
    const kinds = new Map(mechs.map((mech) => [`${mech.sizeClass} ${mech.side}`, mech]));
    const [rows, tops] = await Promise.all([
      lamps,
      picture(scene.gl, `${place}tops.webp`, true),
      scene.prepare(0),
      ...[...kinds.values()].map((mech) => scene.loadMech(mech)),
    ]);
    scene.tops = tops;
    scene.lamps = rows.map(([x = 0, y = 0, z = 0, r = 0, g = 0, b = 0, reach = 1]) => ({ at: { x, y, z }, colour: [r, g, b], reach }));
    return scene;
  }

  private async loadLayers(url: (layer: string) => string): Promise<Layers> {
    const [colour, normal, depth, material] = await Promise.all(LAYER_NAMES.map((name) => picture(this.gl, url(name))));
    return { colour, normal, depth, material } as Layers;
  }

  /** Loads one side of the field, if it is not here yet. */
  async prepare(turn: Turn) {
    if (this.fields.has(turn)) return;
    this.fields.set(turn, await this.loadLayers((name) => `${this.base}art/fields/${this.field.id}/${turn}-${name}.webp`));
  }

  private async loadMech({ sizeClass, side }: Pick<Figure, 'side' | 'sizeClass'>) {
    const letter = SIZES[sizeClass].letter.toLowerCase();
    const team = side === 'player' ? 1 : 2;
    this.mechs.set(
      `${sizeClass} ${side}`,
      await this.loadLayers((name) => `${this.base}art/mechs/${letter}-${name === 'colour' ? `colour-${team}` : name}.webp`),
    );
  }

  /** Where a mech's sheet frame goes in the scene. */
  private frame(figure: Figure, turn: Turn) {
    const cell = CELLS[figure.sizeClass];
    const at = project(this.field, figure.x, figure.y, figure.feet, turn);
    const facing = (figure.facing - 2 * turn + 8) % 8;
    const angle = [1, 0, -1, -1, -1, 0, 1, 1][facing] ?? 0;
    const row = figure.wreck ? WRECK_FRAME : figure.frame;
    return {
      rect: [
        Math.round(at.x - cell.width / 2 - angle * figure.kick),
        Math.round(at.y - cell.height + cell.foot),
        cell.width,
        cell.height,
      ] as const,
      cell: [facing * cell.width, row * cell.height] as const,
      depth: at.depth,
    };
  }

  /** The box a mech fills in the scene, for pointing at it. */
  outline(figure: Figure, turn: Turn) {
    const at = project(this.field, figure.x, figure.y, figure.feet, turn);
    const tall = SIZES[figure.sizeClass].height * (figure.wreck ? 0.5 : 1) * (100 / FEET) * 0.92;
    const wide = { light: 17, medium: 22, heavy: 42 }[figure.sizeClass];
    return { left: at.x - wide, right: at.x + wide, top: at.y - tall, bottom: at.y + 8, depth: at.depth };
  }

  private drawFigures(moment: Moment, pass: 'mech' | 'hidden') {
    const { gl } = this;
    const run = this.programs[pass];
    moment.figures.forEach((figure, index) => {
      const sheet = this.mechs.get(`${figure.sizeClass} ${figure.side}`);
      if (!sheet) return;
      const { rect, cell, depth } = this.frame(figure, moment.turn);
      run.texture('uColour', sheet.colour);
      run.texture('uNormal', sheet.normal);
      run.texture('uDepth', sheet.depth);
      run.texture('uMaterial', sheet.material);
      gl.uniform4i(run.at('uRect'), ...rect);
      gl.uniform2i(run.at('uCell'), ...cell);
      // A hair closer than the ground, so that feet never sink into it.
      gl.uniform1f(run.at('uAt'), depth - 0.012);
      gl.uniform1i(run.at('uUnit'), index + 1);
      gl.uniform1i(run.at('uBurnt'), figure.wreck ? 0b111110 : figure.burnt.reduce((bits, part) => bits | (1 << part), 0));
      gl.uniform1f(run.at('uFlash'), figure.flash);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }

  private writeMarks(marks: readonly Mark[]) {
    const { gl, field } = this;
    const pixels = new Uint8Array(field.width * field.depth * 4);
    for (const { ink, fill, tiles } of marks) {
      const inside = new Set(tiles.map(({ x, y }) => y * field.width + x));
      const has = (x: number, y: number) => x >= 0 && x < field.width && inside.has(y * field.width + x);
      for (const { x, y } of tiles) {
        const sides = (has(x + 1, y) ? 0 : 1) | (has(x, y + 1) ? 0 : 2) | (has(x - 1, y) ? 0 : 4) | (has(x, y - 1) ? 0 : 8);
        pixels.set([ink, Math.round(fill * 255), sides, 255], (y * field.width + x) * 4);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, this.marks);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, field.width, field.depth, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  draw(moment: Moment, view: View) {
    const { gl, programs, buffers, layers, field } = this;
    const ground = this.fields.get(moment.turn);
    if (!ground || !this.tops || gl.isContextLost()) return;
    gl.bindVertexArray(this.empty);
    gl.viewport(0, 0, WIDTH, HEIGHT);
    gl.disable(gl.BLEND);

    // 1. Put the field and the mechs into one set of layers, closest in front.
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers.layers);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    programs.field.use();
    programs.field.texture('uColour', ground.colour);
    programs.field.texture('uNormal', ground.normal);
    programs.field.texture('uDepth', ground.depth);
    programs.field.texture('uMaterial', ground.material);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    programs.mech.use();
    this.drawFigures(moment, 'mech');
    gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers.hidden);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    programs.hidden.use();
    programs.hidden.texture('uFront', layers.depth);
    programs.hidden.texture('uOwner', layers.colour);
    this.drawFigures(moment, 'hidden');

    // 2. Light them.
    const shared = (run: (typeof programs)['light']) => {
      run.use();
      run.texture('uColour', layers.colour);
      run.texture('uNormal', layers.normal);
      run.texture('uDepth', layers.depth);
      run.texture('uMaterial', layers.material);
      gl.uniform1i(run.at('uNight'), moment.night ? 1 : 0);
      gl.uniform1i(run.at('uTurn'), moment.turn);
      gl.uniform2f(run.at('uTiles'), field.width, field.depth);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers.lit);
    shared(programs.light);
    programs.light.texture('uTops', this.tops);
    const dim = moment.night ? 1 : 0.45;
    const lights = [
      ...moment.flashes,
      ...this.lamps.map(({ at, colour, reach }): Lamp => ({ at, reach, colour: [colour[0] * dim, colour[1] * dim, colour[2] * dim] })),
    ].slice(0, shaders.MAX_LIGHTS);
    const places = new Float32Array(shaders.MAX_LIGHTS * 3);
    const shines = new Float32Array(shaders.MAX_LIGHTS * 3);
    const reaches = new Float32Array(shaders.MAX_LIGHTS);
    lights.forEach(({ at, colour, reach }, index) => {
      const spot = toView(at, moment.turn);
      places.set([spot.x, spot.y, spot.z], index * 3);
      shines.set(colour, index * 3);
      reaches[index] = reach;
    });
    gl.uniform1i(programs.light.at('uLights'), lights.length);
    gl.uniform3fv(programs.light.at('uSpot'), places);
    gl.uniform3fv(programs.light.at('uShine'), shines);
    gl.uniform1fv(programs.light.at('uReach'), reaches);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 3. Add water, marks and outlines.
    this.writeMarks(moment.marks);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers.scene);
    shared(programs.compose);
    programs.compose.texture('uLit', this.lit);
    programs.compose.texture('uHidden', this.hidden);
    programs.compose.texture('uMarks', this.marks);
    const number = (id: string | null) => moment.figures.findIndex((figure) => figure.id === id) + 1;
    gl.uniform1f(programs.compose.at('uTime'), moment.time);
    gl.uniform1i(programs.compose.at('uChosen'), number(moment.chosen));
    gl.uniform1i(programs.compose.at('uTarget'), number(moment.target));
    gl.uniform1i(
      programs.compose.at('uFoes'),
      moment.figures.reduce((bits, { side }, index) => (side === 'enemy' ? bits | (1 << (index + 1)) : bits), 0),
    );
    gl.uniform3fv(programs.compose.at('uInks'), INKS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.drawDots(moment.dots);

    // 4. Show it.
    gl.bindVertexArray(this.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    programs.show.use();
    programs.show.texture('uScene', this.scene);
    gl.uniform2f(programs.show.at('uFrom'), view.left, view.top);
    gl.uniform1f(programs.show.at('uZoom'), view.zoom);
    gl.uniform1f(programs.show.at('uTall'), this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private drawDots(dots: readonly Dot[]) {
    if (dots.length === 0) return;
    const { gl } = this;
    const data = new Float32Array(dots.flatMap(({ x, y, size, colour, alpha }) => [x, y, size, ...colour, alpha]));
    gl.bindVertexArray(this.dots.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dots.store);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.programs.dots.use();
    gl.drawArrays(gl.POINTS, 0, dots.length);
    gl.disable(gl.BLEND);
  }

  /** Where something is in the model world, for lights. */
  spot = (x: number, y: number, feet: number) => toWorld(this.field, x, y, feet);

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
