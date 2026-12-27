import { describe, expect, it } from 'vitest';
import { chassis, fields, missions, systems, weapons } from '../../content';
import type { Chassis } from '../../content/schema';
import type { Build, Catalogue } from '../build';
import { createRandom } from '../random';
import { testCatalogue } from '../testing';
import { playOut, playTurn } from './ai';
import { arcOf, directionTo, landing, prospect } from './attack';
import { giveOrder, movesFor, replay, startBattle, strideOf, type Entrant, type Setup } from './battle';
import { readField, reachable, standingHeight, type Field, type FieldPlan } from './field';
import { canSee, coverFrom, distance, type Body } from './sight';
import { summarise, type Entry } from './summary';
import { ACTIONS, findMech, MAX_ROUNDS, mounted, VENT, WATER_COOLING, type Battle, type Mech, type Order } from './state';

const plan = (tiles: string[], heights?: string[], starts?: FieldPlan['starts']): FieldPlan => ({
  id: 'test',
  name: 'Test',
  brief: 'Test',
  tiles,
  heights: heights ?? tiles.map((row) => '0'.repeat(row.length)),
  starts: starts ?? { player: [{ x: 0, y: 0 }], enemy: [{ x: 5, y: 0 }] },
});
const open = (width = 20, depth = 6) => Array.from({ length: depth }, () => '.'.repeat(width));

const frame = testCatalogue.chassis[0] as Chassis;
const catalogue: Catalogue = {
  ...testCatalogue,
  chassis: [frame, { ...frame, id: 'small', name: 'Small', weightClass: 'light' }, { ...frame, id: 'large', name: 'Large', weightClass: 'heavy' }],
};
const build = (equipment: Partial<Build['equipment']>, id = 'frame'): Build => ({
  chassis: id,
  armour: { head: 10, torso: 60, leftArm: 30, rightArm: 30, legs: 40 },
  equipment: { head: [], torso: [], leftArm: [], rightArm: [], legs: [], ...equipment },
});
const entrant = (equipment: Partial<Build['equipment']>, id?: string): Entrant => ({ name: 'Tester', build: build(equipment, id) });
const gun = { rightArm: ['cannon'] };
const begin = (field: Field, player: Entrant = entrant(gun), enemy: Entrant = entrant(gun), seed = 1) =>
  startBattle({ field, seed, player: [player], enemy: [enemy] }, catalogue);

const mech = (battle: Battle, id = 'player-1') => findMech(battle, id) as Mech;
const change = (battle: Battle, id: string, to: Partial<Mech>): Battle => ({
  ...battle,
  mechs: battle.mechs.map((entry) => (entry.id === id ? { ...entry, ...to } : entry)),
});
function must(battle: Battle, order: Order) {
  const outcome = giveOrder(battle, order);
  if (!outcome.ok) throw new Error(outcome.reason);
  return outcome;
}
const reason = (battle: Battle, order: Order) => {
  const outcome = giveOrder(battle, order);
  return outcome.ok ? null : outcome.reason;
};
const fire = (change: Partial<Extract<Order, { type: 'fire' }>> = {}): Order => ({
  type: 'fire',
  mech: 'player-1',
  target: 'enemy-1',
  slot: { location: 'rightArm', index: 0 },
  aim: 'any',
  ...change,
});
const body = (x: number, y: number, sizeClass: Body['sizeClass'] = 'medium'): Body => ({
  at: { x, y },
  sizeClass,
  size: sizeClass === 'heavy' ? 2 : 1,
});

describe('reading a field', () => {
  it('says what is wrong with a drawing', () => {
    expect(() => readField(plan(['..', '.']))).toThrow('row 1 is not 2 tiles long');
    expect(() => readField(plan(['.?']))).toThrow('"?" at 1,0 means nothing');
    expect(() => readField(plan(['..'], ['0x']))).toThrow('the height at 1,0 must be a digit');
    expect(() => readField(plan(['..'], []))).toThrow('one row of heights');
  });
});

describe('walking', () => {
  const costs = (field: Field, size: number, movement: number, others: Body[] = []) =>
    Object.fromEntries(reachable(field, { at: { x: 0, y: 0 }, size }, others, movement).map(({ at, cost }) => [`${at.x},${at.y}`, cost]));

  it('costs one for each tile, and more to climb or wade', () => {
    const field = readField(plan(['..~.'], ['0100']));
    expect(costs(field, 1, 9)).toEqual({ '1,0': 2, '2,0': 4, '3,0': 5 });
  });

  it('cannot climb a ledge, but can jump down one', () => {
    expect(costs(readField(plan(['..'], ['02'])), 1, 9)).toEqual({});
    expect(costs(readField(plan(['..'], ['20'])), 1, 9)).toEqual({ '1,0': 1 });
    expect(costs(readField(plan(['..'], ['30'])), 1, 9)).toEqual({});
  });

  it('keeps a large mech out of gaps that a small one fits through', () => {
    const field = readField(plan(['...H..', '......', '...H..']));
    expect(costs(field, 1, 20)['5,0']).toBeDefined();
    expect(costs(field, 2, 20)['4,0']).toBeUndefined();
    expect(costs(field, 2, 20)['1,1']).toBe(2);
  });

  it('is blocked by other mechs, and gives a path that joins up', () => {
    const field = readField(plan(['...', '...']));
    expect(costs(field, 1, 9, [body(1, 0)])['2,0']).toBe(4);
    for (const { path, at } of reachable(field, { at: { x: 0, y: 0 }, size: 1 }, [], 9)) {
      expect(path.at(-1)).toEqual(at);
      [{ x: 0, y: 0 }, ...path].reduce((a, b) => {
        expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
        return b;
      });
    }
  });
});

describe('seeing and hiding', () => {
  it('a car hides a small mech well, a medium one partly and a large one hardly', () => {
    const field = readField(plan(['......C...', '..........']));
    const hidden = (sizeClass: Body['sizeClass']) => coverFrom(field, body(0, 0), body(7, 0, sizeClass)).hidden;
    expect(hidden('light')).toBeGreaterThan(25);
    expect(hidden('medium')).toBeLessThan(hidden('light'));
    expect(hidden('medium')).toBeGreaterThan(0);
    expect(hidden('heavy')).toBeLessThan(hidden('medium'));
    expect(coverFrom(field, body(0, 0), body(7, 0)).behind).toBe('car');
  });

  it('a house blocks the view, and open ground does not', () => {
    const field = readField(plan(['...H....', '........']));
    expect(canSee(field, body(0, 0), body(7, 0))).toBe(false);
    expect(canSee(field, body(0, 1), body(7, 1))).toBe(true);
  });

  it('always works both ways, on every real field', () => {
    const dice = createRandom(3, 'sight');
    const classes = ['light', 'medium', 'heavy'] as const;
    for (const field of fields) {
      const place = (): Body => {
        for (;;) {
          const found = body(dice.int(0, field.width - 1), dice.int(0, field.depth - 1), classes[dice.int(0, 2)]);
          if (standingHeight(field, found.at, found.size) !== null) return found;
        }
      };
      for (let index = 0; index < 1500; index += 1) {
        const [a, b] = [place(), place()];
        expect(canSee(field, a, b)).toBe(canSee(field, b, a));
        expect(distance(a, b)).toBe(distance(b, a));
      }
    }
  });
});

describe('the odds of a shot', () => {
  const field = readField(plan(open(), undefined, { player: [{ x: 0, y: 2 }], enemy: [{ x: 5, y: 2 }] }));
  const labels = (battle: Battle, aim: 'any' | 'torso' = 'any') => {
    const odds = prospect(battle, mech(battle), mech(battle, 'enemy-1'), mounted(mech(battle), catalogue)[0]?.weapon as never, aim);
    if (typeof odds === 'string') throw new Error(odds);
    return Object.fromEntries(odds.chance.parts.map(({ label, value }) => [label, value]));
  };

  it('are better from the side, and best from behind', () => {
    const battle = begin(field);
    const facing = (direction: number) => change(battle, 'enemy-1', { facing: direction });
    expect(arcOf(mech(facing(4), 'enemy-1'), mech(battle))).toBe('front');
    expect(labels(facing(4))).toEqual({ 'cannon accuracy': 75 });
    expect(labels(facing(2))['From the side']).toBeGreaterThan(0);
    expect(labels(facing(0))['From behind']).toBeGreaterThan(labels(facing(2))['From the side'] ?? 0);
  });

  it('are worse against a mech that walked, unless it has shut down', () => {
    const battle = change(begin(field), 'enemy-1', { facing: 4, moved: 4 });
    expect(labels(battle)['Target moved']).toBe(-6);
    const still = labels(change(battle, 'enemy-1', { shutDown: true }));
    expect(still['Target moved']).toBeUndefined();
    expect(still['Target shut down']).toBe(25);
  });

  it('share hits out to exactly 100, and pass on the share of a lost part', () => {
    const target = mech(begin(field), 'enemy-1');
    const sum = (lands: Record<string, number>) => Object.values(lands).reduce((a, b) => a + b, 0);
    for (const aim of ['any', 'torso', 'arms', 'legs'] as const) expect(sum(landing(target, aim))).toBe(100);
    const legless = { ...target, condition: { ...target.condition, structure: { ...target.condition.structure, legs: 0 } } };
    expect(landing(legless, 'legs')).toMatchObject({ legs: 0 });
    expect(sum(landing(legless, 'legs'))).toBe(100);
  });

  it('points one mech at another', () => {
    const at = (x: number, y: number) => ({ at: { x, y }, size: 1 });
    expect(directionTo(at(0, 0), at(5, 0))).toBe(0);
    expect(directionTo(at(0, 0), at(4, 5))).toBe(1);
    expect(directionTo(at(0, 0), at(-9, 1))).toBe(4);
    expect(directionTo(at(0, 5), at(0, 0))).toBe(6);
  });
});

describe('orders', () => {
  const field = readField(plan(open(), undefined, { player: [{ x: 0, y: 2 }], enemy: [{ x: 9, y: 2 }] }));

  it('spend action points on moving, firing and venting', () => {
    const start = begin(field);
    const stride = strideOf(mech(start));
    const moved = must(start, { type: 'move', mech: 'player-1', to: { x: stride + 1, y: 2 } }).battle;
    expect(mech(moved)).toMatchObject({ at: { x: stride + 1, y: 2 }, actions: ACTIONS - 2, moved: stride + 1, facing: 0 });
    const fired = must(moved, fire()).battle;
    expect(mech(fired)).toMatchObject({ actions: ACTIONS - 4, heat: 3 });
    const vented = must(change(fired, 'player-1', { heat: 20 }), { type: 'vent', mech: 'player-1' }).battle;
    expect(mech(vented)).toMatchObject({ actions: ACTIONS - 5, heat: 20 - VENT });
    expect(mech(start).at).toEqual({ x: 0, y: 2 });
  });

  it('say why they are refused', () => {
    const battle = begin(field);
    expect(reason(battle, { type: 'move', mech: 'enemy-1', to: { x: 8, y: 2 } })).toMatch('not Tester');
    expect(reason(battle, { type: 'move', mech: 'player-1', to: { x: 9, y: 2 } })).toMatch('cannot get there');
    expect(reason(battle, { type: 'vent', mech: 'player-1' })).toMatch('already cool');
    expect(reason(battle, fire({ slot: { location: 'torso', index: 0 } }))).toMatch('gone');
    expect(reason(battle, fire({ target: 'player-1' }))).toMatch('nothing to shoot');
    expect(reason(must(battle, fire()).battle, fire())).toMatch('already fired');
    expect(reason(change(battle, 'player-1', { actions: 1 }), fire())).toMatch('needs 2 action points');
    expect(reason(change(battle, 'enemy-1', { at: { x: 19, y: 2 } }), fire())).toMatch('out of range');
    expect(reason(change(battle, 'player-1', { shutDown: true }), fire())).toMatch('shut down');
    expect(reason({ ...battle, winner: 'player' }, { type: 'end' })).toMatch('over');
  });

  it('roll the same dice whether or not a mech moved about first', () => {
    const still = must(begin(field), fire()).events[0];
    const wandered = must(must(begin(field), { type: 'move', mech: 'player-1', to: { x: 0, y: 1 } }).battle, {
      type: 'move',
      mech: 'player-1',
      to: { x: 0, y: 2 },
    }).battle;
    const after = must(wandered, fire()).events[0];
    expect(after).toMatchObject({ type: 'fire', shots: still?.type === 'fire' ? still.shots : [] });
  });

  it('let an indirect weapon fire over a house only if a teammate can see', () => {
    const walled = readField(plan(['...H......', '..........'], undefined, { player: [{ x: 0, y: 0 }, { x: 4, y: 1 }], enemy: [{ x: 8, y: 0 }] }));
    const lob = { ...catalogue, weapons: catalogue.weapons.map((w) => (w.id === 'cannon' ? { ...w, indirect: true } : w)) };
    const squad = (count: number) =>
      startBattle({ field: walled, seed: 1, player: Array.from({ length: count }, () => entrant(gun)), enemy: [entrant(gun)] }, lob);
    expect(reason(squad(1), fire())).toMatch('no clear line');
    expect(reason(squad(2), fire())).toBeNull();
  });
});

describe('the end of a turn', () => {
  const field = readField(plan(['.....~', '.....~'], undefined, { player: [{ x: 0, y: 0 }], enemy: [{ x: 4, y: 0 }] }));

  it('cools a mech, and cools it more in water', () => {
    const hot = change(begin(field), 'player-1', { heat: 30 });
    expect(mech(must(hot, { type: 'end' }).battle).heat).toBe(20);
    const wet = change(hot, 'player-1', { at: { x: 5, y: 0 } });
    expect(mech(must(wet, { type: 'end' }).battle).heat).toBe(20 - WATER_COOLING);
  });

  it('shuts down a mech that is still over its limit, until it cools', () => {
    const over = must(change(begin(field), 'player-1', { heat: 51 }), { type: 'end' });
    expect(mech(over.battle).shutDown).toBe(true);
    expect(over.events).toContainEqual({ type: 'shutdown', mech: 'player-1' });
    let battle = must(over.battle, { type: 'end' }).battle;
    expect(movesFor(battle, mech(battle))).toEqual([]);
    for (let turn = 0; turn < 6; turn += 1) battle = must(battle, { type: 'end' }).battle;
    expect(mech(battle).shutDown).toBe(false);
  });

  it('gives the other side its action points, and stops at the round limit', () => {
    const second = must(begin(field), { type: 'end' }).battle;
    expect(second).toMatchObject({ turn: 'enemy', round: 1 });
    expect(mech(second, 'enemy-1').actions).toBe(ACTIONS);
    expect(mech(second).actions).toBe(0);
    const last = must({ ...second, round: MAX_ROUNDS }, { type: 'end' }).battle;
    expect(last.winner).toBe('draw');
  });
});

describe('damage to parts', () => {
  const field = readField(plan(open(), undefined, { player: [{ x: 0, y: 2 }], enemy: [{ x: 3, y: 2 }] }));
  const weaken = (battle: Battle, part: Partial<Mech['condition']['structure']>) => {
    const target = mech(battle, 'enemy-1');
    const bare = { head: 0, torso: 0, leftArm: 0, rightArm: 0, legs: 0 };
    return change(battle, 'enemy-1', { condition: { ...target.condition, armour: bare, structure: { ...target.condition.structure, ...part } } });
  };

  it('slows a mech that has lost its legs', () => {
    const battle = weaken(begin(field), { legs: 0 });
    expect(strideOf(mech(battle, 'enemy-1'))).toBe(1);
  });

  it('ends the battle when the last mech falls', () => {
    const almost = weaken(begin(field), { head: 1, torso: 1, leftArm: 1, rightArm: 1, legs: 1 });
    const hit = Array.from({ length: 30 }, (_, seed) => must({ ...almost, seed }, fire())).find(({ battle }) => battle.winner);
    expect(hit?.battle.winner).toBe('player');
    expect(hit?.events.at(-1)).toEqual({ type: 'over', winner: 'player' });
  });

  it('ends the battle when a side has nothing left to shoot with', () => {
    const almost = weaken(begin(field), { rightArm: 1, leftArm: 90, torso: 90, legs: 90, head: 90 });
    const disarmed = Array.from({ length: 60 }, (_, seed) => must({ ...almost, seed }, fire({ aim: 'arms' })).battle).find(
      (battle) => mech(battle, 'enemy-1').condition.structure.rightArm === 0,
    );
    expect(disarmed?.winner).toBe('player');
  });
});

describe('the computer pilot', () => {
  const real: Catalogue = { chassis, systems, weapons };
  const mission = missions[0] as (typeof missions)[number];
  const field = fields.find(({ id }) => id === mission.field) as Field;
  const setup = (seed: number): Setup => ({ field, seed, player: mission.enemy.slice(0, 2), enemy: mission.enemy });

  it('can start every mission, and finish it', () => {
    for (const { enemy, field: id } of missions) {
      const ground = fields.find((entry) => entry.id === id) as Field;
      const end = playOut(startBattle({ field: ground, seed: 5, player: enemy.slice(0, 2), enemy }, real));
      expect(end.winner).not.toBeNull();
    }
  });

  it('gives the same battle again from the same orders', () => {
    const orders: Order[] = [];
    let battle = startBattle(setup(7), real);
    while (!battle.winner) {
      const steps = playTurn(battle);
      orders.push(...steps.map(({ order }) => order));
      battle = steps.at(-1)?.battle ?? battle;
    }
    expect(replay(setup(7), orders, real).battle).toEqual(battle);
    expect(() => replay(setup(7), [{ type: 'vent', mech: 'player-1' }], real)).toThrow('Order 1 is not allowed');
  });

  it('beats a squad that gives random orders at least 95% of the time', () => {
    const wins = Array.from({ length: 20 }, (_, index) => {
      const dice = createRandom(index, 'chaos');
      const chaos: typeof playTurn = (start) => {
        const steps: ReturnType<typeof playTurn> = [];
        let battle = start;
        const give = (order: Order) => {
          const outcome = giveOrder(battle, order);
          if (outcome.ok) steps.push({ order, battle: (battle = outcome.battle), events: outcome.events });
        };
        for (const { id } of start.mechs.filter(({ side }) => side === start.turn)) {
          const moves = movesFor(battle, mech(battle, id));
          const move = moves[dice.int(0, Math.max(0, moves.length - 1))];
          if (move && dice.chance(60)) give({ type: 'move', mech: id, to: move.at });
          for (const { slot } of mounted(mech(battle, id), real)) {
            give({ type: 'fire', mech: id, target: `player-${dice.int(1, 3)}`, slot, aim: 'any' });
          }
        }
        give({ type: 'end' });
        return steps;
      };
      const start = startBattle({ field, seed: index, player: mission.enemy.slice(0, 2), enemy: mission.enemy.slice(0, 2) }, real);
      return playOut(start, { enemy: chaos }).winner === 'player';
    }).filter(Boolean).length;
    expect(wins).toBeGreaterThanOrEqual(19);
  }, 60_000);
});

describe('the report', () => {
  const mission = missions[0] as (typeof missions)[number];
  const field = fields.find(({ id }) => id === mission.field) as Field;
  const start = startBattle({ field, seed: 11, player: mission.enemy.slice(0, 2), enemy: mission.enemy }, { chassis, systems, weapons });
  const entries: Entry[] = [];
  let battle = start;
  while (!battle.winner) {
    const steps = playTurn(battle);
    entries.push(...steps);
    battle = steps.at(-1)?.battle ?? battle;
  }
  const summary = summarise(start, entries);

  it('accounts for every point of damage on both sides', () => {
    const sum = (side: 'player' | 'enemy', field: 'dealt' | 'taken') =>
      summary.mechs.filter((entry) => entry.side === side).reduce((total, entry) => total + entry[field], 0);
    expect(sum('player', 'dealt')).toBe(sum('enemy', 'taken'));
    expect(sum('enemy', 'dealt')).toBe(sum('player', 'taken'));
    expect(summary.luck.dealt).toBe(sum('player', 'dealt'));
    expect(sum('player', 'dealt')).toBeGreaterThan(0);
  });

  it('names the winner, a turning point, and gives advice only after a loss', () => {
    expect(summary.winner).toBe(battle.winner);
    expect(summary.turning?.round).toBeGreaterThan(0);
    expect(summary.advice === null).toBe(summary.winner === 'player');
  });
});
