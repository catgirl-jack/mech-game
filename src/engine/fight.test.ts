import { describe, expect, it } from 'vitest';
import { fight, SIDES, type Fight, type FightSetup, type FightState } from './fight';
import { checkOrders, DEFAULT_ORDERS, type Orders } from './orders';
import { sampleFight, testCatalogue, testFighter } from './testing';

const cannons = { leftArm: ['cannon'], rightArm: ['cannon'] };
const run = (change: Partial<FightSetup> = {}): Fight =>
  fight({ seed: 1, distance: 600, player: testFighter(cannons), enemy: testFighter(cannons), ...change }, testCatalogue);
const after = (result: Fight, round: number) => result.states[round] as Required<FightState>;
const wins = (change: Partial<FightSetup>, fights = 300) =>
  Array.from({ length: fights }, (_, seed) => run({ ...change, seed })).filter(({ winner }) => winner === 'player').length /
  fights;

describe('a fight', () => {
  it('is the same every time for the same seed, and different for another', () => {
    expect(sampleFight(4)).toEqual(sampleFight(4));
    expect(sampleFight(4).states).not.toEqual(sampleFight(5).states);
  });

  it('favours neither side when the mechs are the same', () => {
    let player = 0;
    let enemy = 0;
    for (let seed = 0; seed < 2_000; seed += 1) {
      const { winner } = run({ seed });
      if (winner === 'player') player += 1;
      if (winner === 'enemy') enemy += 1;
    }
    // Four standard deviations either side of an even split.
    expect(Math.abs(player - enemy)).toBeLessThan(4 * Math.sqrt(player + enemy));
  });

  it('always finishes, and says how', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const result = sampleFight(seed);
      expect(result.rounds).toBeLessThanOrEqual(60);
      if (result.winner) expect(result.ending).not.toBeNull();
    }
  });

  it('is a draw when time runs out', () => {
    const popgun = testFighter({ torso: ['popgun'] });
    expect(run({ player: popgun, enemy: popgun })).toMatchObject({ winner: null, ending: null, rounds: 60 });
  });

  it('is a draw when both are destroyed in the same round, because both fire at once', () => {
    const draws = Array.from({ length: 2_000 }, (_, seed) => run({ seed })).filter(
      ({ winner, ending }) => winner === null && ending !== null,
    );
    expect(draws.length).toBeGreaterThan(0);
    for (const { states, rounds } of draws) {
      for (const side of SIDES) expect(states[rounds]?.[side].exit).not.toBeNull();
    }
  });

  it('refuses mechs and orders that break the rules', () => {
    expect(() => run({ player: testFighter({}) })).toThrow('Tester cannot fight. The mech has no weapons.');
    expect(() => run({ player: testFighter(cannons, { range: 0 }) })).toThrow('The range order');
    for (const distance of [19, 1000, 50.5]) expect(() => run({ distance })).toThrow(RangeError);
  });
});

describe('orders', () => {
  it('to keep a range are followed', () => {
    const distances = (range: number) =>
      run({
        player: testFighter({ torso: ['popgun'] }, { range }),
        enemy: testFighter({ torso: ['popgun'] }, { range: 300 }),
      }).states.map(({ distance }) => distance);
    expect(distances(300).slice(0, 4)).toEqual([600, 300, 300, 300]);
    // Walking backwards is slower, so a mech that wants to be close always gets there in the end.
    expect(distances(900).at(-1)).toBe(300);
  });

  it('never carry two mechs past each other, or past where both want to be', () => {
    for (const [range, start] of [[50, 60], [100, 700], [500, 60], [900, 60]] as const) {
      const popgun = testFighter({ torso: ['popgun'] }, { range });
      const { states } = run({ player: popgun, enemy: popgun, distance: start });
      const distances = states.map(({ distance }) => distance);
      expect(distances.at(-1)).toBe(range);
      expect(Math.min(...distances)).toBe(Math.min(range, start));
      expect(Math.max(...distances)).toBe(Math.max(range, start));
    }
  });

  it('to close in are not beaten by an enemy that keeps backing away', () => {
    const shotgun = testFighter({ leftArm: ['shotgun'], rightArm: ['shotgun'] }, { range: 100 });
    const { states } = run({ player: shotgun, enemy: testFighter({ torso: ['popgun'] }, { range: 900 }) });
    expect(states.some(({ log }) => log?.player.shots.length)).toBe(true);
  });

  it('to aim at the legs cripple more mechs', () => {
    const crippled = (aim: Orders['aim']) =>
      Array.from({ length: 300 }, (_, seed) => run({ seed, player: testFighter(cannons, { aim }) })).filter(
        ({ states }) => states.at(-1)?.enemy.condition.structure.legs === 0,
      ).length;
    expect(crippled('legs')).toBeGreaterThan(2 * crippled('any'));
  });

  it('about heat decide whether a mech holds fire or shuts down', () => {
    const lasers = { torso: ['laser', 'laser'], leftArm: ['laser'] };
    const behaviour = (heat: number) => {
      const { states } = run({ player: testFighter(lasers, { heat }) });
      const logs = states.flatMap(({ log }) => (log ? [log.player] : []));
      return {
        shutDown: logs.some(({ wasShutDown }) => wasShutDown),
        held: logs.some(({ held }) => held.some(({ reason }) => reason === 'heat')),
        hottest: Math.max(...states.map(({ player }) => player.heat)),
      };
    };
    expect(behaviour(50)).toMatchObject({ shutDown: false, held: true });
    expect(behaviour(50).hottest).toBeLessThanOrEqual(20);
    expect(behaviour(100)).toMatchObject({ shutDown: false, held: true });
    expect(behaviour(200)).toMatchObject({ shutDown: true });
  });

  it('to withdraw take four rounds, and usually save the mech', () => {
    const endings = Array.from({ length: 200 }, (_, seed) =>
      run({ seed, player: testFighter(cannons, { range: 600, retreat: 70 }), enemy: testFighter(cannons, { range: 600 }) }),
    ).filter(({ winner }) => winner === 'enemy');
    const escaped = endings.filter(({ ending }) => ending === 'escaped');
    expect(escaped.length).toBeGreaterThan(endings.length / 2);
    for (const { states } of escaped) {
      expect(states.at(-1)?.player.condition.structure.torso).toBeGreaterThan(0);
      expect(states.filter(({ log }) => log?.player.withdrawing)).toHaveLength(4);
      for (const { log } of states) if (log?.player.withdrawing) expect(log.player.shots).toEqual([]);
    }
  });

  it('are checked, and every problem is listed', () => {
    expect(checkOrders(DEFAULT_ORDERS)).toEqual([]);
    const bad = { range: 49, aim: 'toString', heat: 201, retreat: 0.5 } as unknown as Orders;
    expect(checkOrders(bad)).toHaveLength(4);
  });
});

describe('damage changes how a mech fights', () => {
  it('stops a mech without legs from moving or withdrawing', () => {
    const results = Array.from({ length: 200 }, (_, seed) =>
      run({ seed, player: testFighter(cannons, { aim: 'legs' }), enemy: testFighter(cannons, { retreat: 90 }, { legs: 0 }) }),
    );
    let checked = 0;
    for (const { states } of results) {
      const fell = states.findIndex(({ enemy }) => enemy.condition.structure.legs === 0);
      for (const { log } of fell < 0 ? [] : states.slice(fell + 1)) {
        expect(log?.enemy).toMatchObject({ withdrawing: false });
        expect(log?.enemy.moved).toBeCloseTo(0);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('never fires a weapon that has been lost', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const { states } = sampleFight(seed);
      states.forEach((state, round) => {
        const before = states[round - 1];
        if (!before || !state.log) return;
        for (const side of SIDES) {
          for (const { weapon, location } of state.log[side].shots) {
            expect(before[side].condition.equipment[location]).toContain(weapon.id);
          }
        }
      });
    }
  });

  it('makes a mech with no weapons left withdraw', () => {
    const results = Array.from({ length: 300 }, (_, seed) =>
      run({ seed, player: testFighter(cannons, { aim: 'arms' }), enemy: testFighter({ leftArm: ['popgun'] }) }),
    );
    expect(results.some(({ ending }) => ending === 'escaped')).toBe(true);
  });

  it('is never missing from the log', () => {
    const start = after(sampleFight(3), 0);
    const end = sampleFight(3).states.at(-1);
    const lost = sampleFight(3).states.flatMap(({ log }) => log?.player.shots.flatMap(({ impacts }) => impacts) ?? []);
    const armour = (state: FightState | undefined) =>
      Object.values(state?.enemy.condition.armour ?? {}).reduce((sum, value) => sum + value, 0);
    expect(armour(start) - armour(end)).toBe(lost.reduce((sum, { armourLost }) => sum + armourLost, 0));
  });
});

describe('a better build', () => {
  it('wins more often', () => {
    expect(wins({ player: testFighter({ ...cannons, torso: ['cannon'] }) })).toBeGreaterThan(0.6);
    expect(wins({ enemy: testFighter(cannons, {}, { torso: 80, legs: 60 }) })).toBeLessThan(0.4);
  });
});
