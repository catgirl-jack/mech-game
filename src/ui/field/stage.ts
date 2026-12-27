import { LOCATIONS, type Weapon } from '../../content/schema';
import type { Event } from '../../engine/battle/battle';
import { standingHeight, tileAt, type Field, type Point } from '../../engine/battle/field';
import { isOut, type Battle, type Mech } from '../../engine/battle/state';
import { DIRECTIONS, directionTo } from '../../engine/battle/attack';
import { LOCATION_NAMES } from '../../engine/build';
import { HEIGHT, project, tileUnder, WIDTH, type Turn } from './project';
import { WALK_FRAMES, type Dot, type Figure, type Lamp, type Mark, type Scene, type View } from './scene';

export interface Label {
  id: number;
  text: string;
  tone: 'hit' | 'miss' | 'gone' | 'cool';
  /** Position in the canvas, in CSS pixels. */
  x: number;
  y: number;
  born: number;
}

interface Particle extends Dot {
  vx: number;
  vy: number;
  /** Pull downwards. Smoke rises, so its pull is negative. */
  pull: number;
  life: number;
  age: number;
}

const FIRE = [1, 0.62, 0.2] as const;
const HOT = [1, 0.94, 0.72] as const;
const SMOKE = [0.2, 0.2, 0.24] as const;
const DUST = [0.5, 0.44, 0.38] as const;
const BEAMS: Record<string, readonly [number, number, number]> = { cutter: [1, 0.36, 0.3], 'long-beam': [0.35, 0.95, 1] };

const CHEST = { light: 8, medium: 13, heavy: 21 } as const;
const REACH = { light: 0.35, medium: 0.55, heavy: 1.0 } as const;
const WALK_MS = { light: 130, medium: 170, heavy: 260 } as const;

const figureOf = (field: Field, mech: Mech): Figure => ({
  id: mech.id,
  side: mech.side,
  sizeClass: mech.sizeClass,
  x: mech.at.x + mech.size / 2,
  y: mech.at.y + mech.size / 2,
  feet: standingHeight(field, mech.at, mech.size) ?? 0,
  facing: mech.facing,
  frame: 0,
  wreck: isOut(mech),
  burnt: LOCATIONS.flatMap((location, index) => (mech.condition.structure[location] === 0 ? [index + 1] : [])),
  flash: 0,
  kick: 0,
});

/** Runs the picture: where the view is, what is moving, and how each event in a battle looks. */
export class Stage {
  turn: Turn = 0;
  night = false;
  chosen: string | null = null;
  target: string | null = null;
  marks: readonly Mark[] = [];
  speed = 1;
  view: View = { zoom: 1, left: 0, top: 0 };
  private figures: Figure[] = [];
  private flashes: (Lamp & { born: number; life: number })[] = [];
  private particles: Particle[] = [];
  private lines: { dots: Dot[]; until: number }[] = [];
  private frameId = 0;
  private last = 0;
  private odd = false;
  private playing = 0;
  private tick: ((now: number) => void)[] = [];
  private labels = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private readonly scene: Scene,
    private readonly canvas: HTMLCanvasElement,
    private readonly field: Field,
    private readonly onLabel: (label: Label) => void,
  ) {
    this.frameId = requestAnimationFrame(this.loop);
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.scene.dispose();
  }

  sync(battle: Battle) {
    this.figures = battle.mechs.map((mech) => figureOf(this.field, mech));
  }

  // --- The view -------------------------------------------------------------------------------------------------

  private get density() {
    return this.canvas.width / Math.max(1, this.canvas.clientWidth);
  }

  /** The whole-number zoom that comes closest to showing exactly the entire field. */
  private get fitZoom() {
    return Math.max(1, Math.round(Math.min(this.canvas.width / 880, this.canvas.height / 560)));
  }

  /** Matches the drawing to the size of its box. Small screens start closer in, because a tile must fit a fingertip. */
  resize(first = false) {
    const density = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * density));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * density));
    if (first) {
      const comfortable = Math.round((38 * density) / 48);
      this.view = { ...this.view, zoom: Math.max(this.fitZoom, comfortable) };
      this.centre(WIDTH / 2, HEIGHT / 2 + 10);
    }
    this.settle();
  }

  private get span() {
    return { width: this.canvas.width / this.view.zoom, height: this.canvas.height / this.view.zoom };
  }

  /** Keeps the field in sight. */
  private settle() {
    const { width, height } = this.span;
    const limit = (value: number, span: number, size: number) =>
      span >= size ? (size - span) / 2 : Math.max(0, Math.min(size - span, value));
    this.view = { ...this.view, left: Math.round(limit(this.view.left, width, WIDTH)), top: Math.round(limit(this.view.top, height, HEIGHT)) };
  }

  private centre(x: number, y: number) {
    const { width, height } = this.span;
    this.view = { ...this.view, left: x - width / 2, top: y - height / 2 };
    this.settle();
  }

  pan(dx: number, dy: number) {
    const scale = this.density / this.view.zoom;
    this.view = { ...this.view, left: this.view.left - dx * scale, top: this.view.top - dy * scale };
    const { width, height } = this.span;
    const limit = (value: number, span: number, size: number) =>
      span >= size ? (size - span) / 2 : Math.max(0, Math.min(size - span, value));
    this.view = { ...this.view, left: limit(this.view.left, width, WIDTH), top: limit(this.view.top, height, HEIGHT) };
  }

  zoom(step: number) {
    const { width, height } = this.span;
    const [x, y] = [this.view.left + width / 2, this.view.top + height / 2];
    this.view = { ...this.view, zoom: Math.max(1, Math.min(this.fitZoom + 3, this.view.zoom + step)) };
    this.centre(x, y);
  }

  async rotate(step: 1 | -1) {
    const turn = ((this.turn + step + 4) % 4) as Turn;
    await this.scene.prepare(turn);
    this.turn = turn;
    const chosen = this.figures.find(({ id }) => id === this.chosen);
    if (chosen) this.look(chosen, true);
  }

  /** Brings a mech into view, only if it is near the edge or out of sight. */
  look(figure: Pick<Figure, 'x' | 'y' | 'feet'>, force = false) {
    const at = project(this.field, figure.x, figure.y, figure.feet, this.turn);
    const { width, height } = this.span;
    const edge = Math.min(110, width / 4, height / 4);
    const inside = at.x > this.view.left + edge && at.x < this.view.left + width - edge && at.y - 40 > this.view.top + edge && at.y < this.view.top + height - edge / 2;
    if (force || !inside) this.centre(at.x, at.y - 40);
  }

  lookAt(id: string) {
    const figure = this.figures.find((entry) => entry.id === id);
    if (figure) this.look(figure);
  }

  /** From a point on the page to a point in the scene. */
  private toScene(clientX: number, clientY: number) {
    const box = this.canvas.getBoundingClientRect();
    const scale = this.density / this.view.zoom;
    return { x: (clientX - box.left) * scale + this.view.left, y: (clientY - box.top) * scale + this.view.top };
  }

  private toCanvas(x: number, y: number) {
    const scale = this.view.zoom / this.density;
    return { x: (x - this.view.left) * scale, y: (y - this.view.top) * scale };
  }

  /** What is under the pointer: the closest mech, or else a tile. */
  under(clientX: number, clientY: number): { mech: string | null; tile: Point | null } {
    const { x, y } = this.toScene(clientX, clientY);
    const hit = this.figures
      .map((figure) => ({ figure, box: this.scene.outline(figure, this.turn) }))
      .filter(({ figure, box }) => !figure.wreck && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
      .sort((a, b) => a.box.depth - b.box.depth)[0];
    return { mech: hit?.figure.id ?? null, tile: tileUnder(this.field, x, y, this.turn) };
  }

  // --- Time ----------------------------------------------------------------------------------------------------

  private readonly loop = (now: number) => {
    this.frameId = requestAnimationFrame(this.loop);
    this.tick = this.tick.filter((step) => {
      step(now);
      return !(step as { done?: boolean }).done;
    });
    // With nothing but water moving, half the frames are enough, and kinder to a battery.
    this.odd = !this.odd;
    const busy = this.playing > 0 || this.particles.length > 0 || this.flashes.length > 0;
    if (!busy && this.odd) return;
    const passed = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.advance(passed, now);
    this.scene.draw(
      {
        figures: this.figures,
        marks: this.marks,
        flashes: this.flashes.map((flash) => {
          const left = Math.max(0, 1 - (now - flash.born) / flash.life);
          return { ...flash, colour: [flash.colour[0] * left, flash.colour[1] * left, flash.colour[2] * left] as const };
        }),
        dots: [...this.lines.flatMap(({ dots }) => dots), ...this.particles],
        chosen: this.chosen,
        target: this.target,
        turn: this.turn,
        night: this.night,
        time: this.still ? 0 : now / 1000,
      },
      this.view,
    );
  };

  private advance(passed: number, now: number) {
    this.flashes = this.flashes.filter(({ born, life }) => now - born < life);
    this.lines = this.lines.filter(({ until }) => now < until);
    if (!this.still) {
      for (const figure of this.figures) {
        const chance = figure.wreck ? 9 : figure.burnt.length * 2;
        if (chance > 0 && Math.random() < chance * passed) this.smoke(figure);
      }
    }
    this.particles = this.particles
      .map((dot) => ({ ...dot, x: dot.x + dot.vx * passed, y: dot.y + dot.vy * passed, vy: dot.vy + dot.pull * passed, age: dot.age + passed, alpha: dot.alpha * (dot.age > dot.life * 0.6 ? 0.92 : 1) }))
      .filter(({ age, life }) => age < life);
  }

  /** Runs something over time. Finishes at once for anyone who has asked for less motion. */
  private run(ms: number, step: (share: number) => void): Promise<void> {
    if (this.still) {
      step(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let began = 0;
      const each = Object.assign(
        (now: number) => {
          began ||= now;
          const share = Math.min(1, ((now - began) * this.speed) / ms);
          step(share);
          if (share === 1) {
            each.done = true;
            resolve();
          }
        },
        { done: false },
      );
      this.tick.push(each);
    });
  }

  private wait = (ms: number) => this.run(ms, () => undefined);

  // --- Effects -------------------------------------------------------------------------------------------------

  private say(figure: Figure, text: string, tone: Label['tone'], row = 0) {
    const box = this.scene.outline(figure, this.turn);
    const at = this.toCanvas((box.left + box.right) / 2, box.top);
    this.onLabel({ id: (this.labels += 1), text, tone, x: at.x, y: Math.max(24, at.y) + row * 22, born: performance.now() });
  }

  private light(x: number, y: number, feet: number, colour: Lamp['colour'], reach: number, life: number) {
    this.flashes.push({ at: this.scene.spot(x, y, feet), colour, reach, born: performance.now(), life });
  }

  private burst(x: number, y: number, count: number, colour: Dot['colour'], push: number, size = 2, pull = 160, life = 0.5) {
    if (this.still) return;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const force = push * (0.3 + Math.random() * 0.7);
      this.particles.push({ x, y, size, colour, alpha: 1, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force * 0.7 - push * 0.35, pull, life: life * (0.5 + Math.random() * 0.5), age: 0 });
    }
  }

  private smoke(figure: Figure, count = 1) {
    const at = project(this.field, figure.x, figure.y, figure.feet + CHEST[figure.sizeClass] * (figure.wreck ? 0.7 : 1.2), this.turn);
    for (let index = 0; index < count; index += 1) {
      const shade = 0.7 + Math.random() * 0.6;
      this.particles.push({ x: at.x + (Math.random() - 0.5) * 14, y: at.y + (Math.random() - 0.5) * 6, size: 3 + Math.floor(Math.random() * 3), colour: [SMOKE[0] * shade, SMOKE[1] * shade, SMOKE[2] * shade], alpha: 0.55, vx: 4 + Math.random() * 6, vy: -16 - Math.random() * 12, pull: -4, life: 1.6 + Math.random(), age: 0 });
    }
  }

  private async walk(figure: Figure, path: readonly Point[], size: number) {
    const each = WALK_MS[figure.sizeClass];
    let strides = 0;
    for (const tile of path) {
      const from = { x: figure.x, y: figure.y, feet: figure.feet };
      const to = { x: tile.x + size / 2, y: tile.y + size / 2, feet: standingHeight(this.field, tile, size) ?? 0 };
      const heading = DIRECTIONS.findIndex(({ x, y }) => x === Math.sign(to.x - from.x) && y === Math.sign(to.y - from.y));
      if (heading >= 0) figure.facing = heading;
      await this.run(each, (share) => {
        figure.x = from.x + (to.x - from.x) * share;
        figure.y = from.y + (to.y - from.y) * share;
        // Step up early and land late, so that feet never cut through a ledge.
        const rise = to.feet >= from.feet ? Math.min(1, share * 2.5) : Math.max(0, share * 2.5 - 1.5);
        figure.feet = from.feet + (to.feet - from.feet) * rise;
        figure.frame = 1 + (Math.floor((strides + share) * WALK_FRAMES * (figure.sizeClass === 'heavy' ? 0.75 : 0.6)) % WALK_FRAMES);
      });
      strides += 1;
      const wet = tileAt(this.field, tile.x, tile.y)?.ground === 'water';
      const foot = project(this.field, to.x, to.y, to.feet, this.turn);
      if (wet) this.burst(foot.x, foot.y, 7, [0.55, 0.7, 0.8], 34, 1, 120, 0.5);
      else if (figure.sizeClass === 'heavy') this.burst(foot.x, foot.y, 6, DUST, 24, 2, 40, 0.5);
      this.look(figure);
    }
    figure.frame = 0;
  }

  /** A straight line of light, drawn for a moment. */
  private beam(from: { x: number; y: number }, to: { x: number; y: number }, colour: Dot['colour'], width: number, ms: number) {
    const length = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const dots: Dot[] = [];
    for (let step = 0; step < length; step += 1) {
      const [x, y] = [from.x + ((to.x - from.x) * step) / length, from.y + ((to.y - from.y) * step) / length];
      dots.push({ x, y, size: width + 2, colour, alpha: 0.35 });
    }
    for (let step = 0; step < length; step += 1) {
      const [x, y] = [from.x + ((to.x - from.x) * step) / length, from.y + ((to.y - from.y) * step) / length];
      dots.push({ x, y, size: width, colour: HOT, alpha: 1 });
    }
    this.lines.push({ dots, until: performance.now() + ms / this.speed });
  }

  private async fire(event: Extract<Event, { type: 'fire' }>, weapon: Weapon, after: Battle) {
    const shooter = this.figures.find(({ id }) => id === event.mech);
    const target = this.figures.find(({ id }) => id === event.target);
    const [shooterAfter, targetAfter] = [event.mech, event.target].map((id) => after.mechs.find((mech) => mech.id === id));
    if (!shooter || !target || !shooterAfter || !targetAfter) return;
    shooter.facing = directionTo(shooterAfter, targetAfter);
    this.look({ x: (shooter.x + target.x) / 2, y: (shooter.y + target.y) / 2, feet: 0 });
    await this.wait(220);

    const aim = DIRECTIONS[shooter.facing] ?? { x: 0, y: 0 };
    const long = Math.hypot(aim.x, aim.y) || 1;
    const reach = REACH[shooter.sizeClass];
    const [mx, my] = [shooter.x + (aim.x / long) * reach, shooter.y + (aim.y / long) * reach];
    const high = shooter.feet + CHEST[shooter.sizeClass];
    const chest = target.feet + CHEST[target.sizeClass];
    const energy = weapon.type === 'energy';
    const tint = BEAMS[weapon.id] ?? FIRE;
    const lobbed = weapon.indirect;
    const missile = weapon.type === 'missile';

    const shoot = async (hit: boolean, index: number) => {
      await this.wait(index * (missile ? 110 : 45));
      const from = project(this.field, mx, my, high, this.turn);
      const stray = hit ? 0.25 : 1.6;
      const end = {
        x: target.x + (Math.random() - 0.5) * stray + (hit ? 0 : Math.sign(target.x - shooter.x) * 0.7),
        y: target.y + (Math.random() - 0.5) * stray + (hit ? 0 : Math.sign(target.y - shooter.y) * 0.7),
        feet: hit ? chest + (Math.random() - 0.5) * 6 : target.feet,
      };
      const to = project(this.field, end.x, end.y, end.feet, this.turn);
      this.light(mx, my, high, energy ? [tint[0] * 5, tint[1] * 5, tint[2] * 5] : [8, 4.2, 1.5], energy ? 2.2 : 2.8, energy ? 260 : 130);
      this.burst(from.x, from.y, energy ? 3 : 8, energy ? tint : HOT, 60, 2, 0, 0.12);
      if (missile) this.burst(from.x, from.y, 5, SMOKE, 18, 4, -8, 0.9);
      void this.run(140, (share) => {
        shooter.kick = Math.round((1 - share) * (energy ? 1 : 3));
      });
      if (energy) this.beam(from, to, tint, weapon.actions > 1 ? 3 : 2, 200);
      else {
        const distance = Math.hypot(to.x - from.x, to.y - from.y);
        const arch = lobbed ? 110 : missile ? 16 : 0;
        await this.run(lobbed ? 620 : missile ? 380 : Math.max(60, distance * 0.45), (share) => {
          const x = from.x + (to.x - from.x) * share;
          const y = from.y + (to.y - from.y) * share - Math.sin(share * Math.PI) * arch;
          this.lines.push({ dots: [{ x, y, size: 3, colour: HOT, alpha: 1 }, { x: x - (to.x - from.x) * 0.015, y: y - (to.y - from.y) * 0.015, size: 2, colour: FIRE, alpha: 0.8 }], until: performance.now() + 30 });
          if (missile && !this.still) this.particles.push({ x, y, size: 3, colour: SMOKE, alpha: 0.4, vx: 0, vy: -3, pull: -4, life: 0.7, age: 0 });
        });
      }
      this.light(end.x, end.y, end.feet + 2, hit ? [6, 2.8, 0.9] : [2.5, 1.5, 0.8], hit ? 1.8 : 1.1, 200);
      this.burst(to.x, to.y, hit ? 12 : 6, hit ? FIRE : DUST, hit ? 90 : 40, 2, 220, 0.5);
      if (hit) {
        this.burst(to.x, to.y, 5, HOT, 60, 1, 160, 0.35);
        void this.run(150, (share) => {
          target.flash = 0.7 * (1 - share);
        });
      }
    };
    await Promise.all(event.shots.map((impacts, index) => shoot(impacts.length > 0, index)));

    // Say what it did, one line for each part.
    const impacts = event.shots.flat();
    const lost = new Map<string, number>();
    for (const { location, armourLost, structureLost } of impacts) {
      const name = LOCATION_NAMES[location];
      lost.set(name, (lost.get(name) ?? 0) + armourLost + structureLost);
    }
    let row = 0;
    if (lost.size === 0) this.say(target, event.shots.length > 1 ? 'All missed' : 'Miss', 'miss');
    for (const [name, amount] of lost) this.say(target, `${name} −${amount}`, 'hit', row++);
    for (const { location, destroyed } of impacts) if (destroyed) this.say(target, `${LOCATION_NAMES[location]} gone`, 'gone', row++);
    const updated = figureOf(this.field, targetAfter);
    target.burnt = updated.burnt;
    if (event.knockedOut) await this.explode(target);
    await this.wait(event.shots.flat().length > 0 ? 520 : 380);
  }

  private async explode(figure: Figure) {
    const at = project(this.field, figure.x, figure.y, figure.feet + CHEST[figure.sizeClass], this.turn);
    const big = { light: 1, medium: 1.4, heavy: 2 }[figure.sizeClass];
    for (let blast = 0; blast < 3; blast += 1) {
      const [dx, dy] = [(Math.random() - 0.5) * 24 * big, (Math.random() - 0.5) * 24 * big];
      this.light(figure.x, figure.y, figure.feet + CHEST[figure.sizeClass], [11, 5.5, 1.8], 2.6 + big * 0.7, 320);
      this.burst(at.x + dx, at.y + dy, 26 * big, FIRE, 130 * big, 3, 200, 0.7);
      this.burst(at.x + dx, at.y + dy, 14 * big, HOT, 80 * big, 3, 100, 0.4);
      if (blast === 1) figure.wreck = true;
      if (!this.still) this.smoke(figure, 10);
      await this.wait(170);
    }
    this.say(figure, 'Knocked out', 'gone');
    await this.wait(500);
  }

  /** Shows one event. The battle passed in is the one after it happened. */
  async play(event: Event, after: Battle, weapon: (id: string) => Weapon | undefined) {
    this.playing += 1;
    try {
      const figure = 'mech' in event ? this.figures.find(({ id }) => id === event.mech) : undefined;
      const mech = 'mech' in event ? after.mechs.find(({ id }) => id === event.mech) : undefined;
      if (event.type === 'move' && figure && mech) {
        this.look(figure);
        await this.walk(figure, event.path, mech.size);
        await this.wait(80);
        figure.facing = mech.facing;
      } else if (event.type === 'fire') {
        const used = weapon(event.weapon);
        if (used) await this.fire(event, used, after);
      } else if (event.type === 'vent' && figure) {
        this.say(figure, `Heat −${event.cooled}`, 'cool');
        const at = project(this.field, figure.x, figure.y, figure.feet + CHEST[figure.sizeClass], this.turn);
        this.burst(at.x, at.y, 16, [0.85, 0.88, 0.92], 46, 3, -30, 0.8);
        await this.wait(320);
      } else if (event.type === 'shutdown' && figure) {
        this.look(figure);
        this.say(figure, 'Shut down', 'gone');
        await this.wait(700);
      } else if (event.type === 'restart' && figure) {
        this.say(figure, 'Restarted', 'cool');
        await this.wait(400);
      }
    } finally {
      this.playing -= 1;
    }
  }

}
