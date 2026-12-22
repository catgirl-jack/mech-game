import { describe, expect, it } from 'vitest';
import { fight, SIDES, type FightSetup } from './fight';
import { countWins, LOSSES, reportBattle, type Cause } from './report';
import { sampleFight, testCatalogue, testFighter } from './testing';

const cannons = { leftArm: ['cannon'], rightArm: ['cannon'] };
const setup = (change: Partial<FightSetup>): FightSetup => ({
  seed: 1,
  distance: 600,
  player: testFighter(cannons),
  enemy: testFighter(cannons),
  ...change,
});
/** The most common cause of a loss for the player, over many fights. */
const usualCause = (change: Partial<FightSetup>) => {
  const counts = new Map<Cause | null, number>();
  for (let seed = 0; seed < 200; seed += 1) {
    const result = fight(setup({ ...change, seed }), testCatalogue);
    if (result.winner !== 'enemy') continue;
    const { cause } = reportBattle(result, testCatalogue);
    counts.set(cause, (counts.get(cause) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
};

describe('a battle report', () => {
  it('accounts for every point of possible damage', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const { sides } = reportBattle(sampleFight(seed), testCatalogue);
      for (const side of SIDES) {
        const { possible, done, lost } = sides[side];
        expect(done + LOSSES.reduce((sum, loss) => sum + lost[loss], 0)).toBeCloseTo(possible, 6);
        for (const loss of LOSSES) if (loss !== 'luck' && loss !== 'aim') expect(lost[loss]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('matches the damage each mech actually took', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const result = sampleFight(seed);
      const { sides } = reportBattle(result, testCatalogue);
      const left = Object.values(result.states.at(-1)?.enemy.condition ?? {})
        .slice(0, 2)
        .flatMap((group) => Object.values(group as Record<string, number>))
        .reduce((sum, value) => sum + value, 0);
      expect(sides.player.done).toBe(sides.enemy.toughness - left);
      expect(sides.player.weapons.reduce((sum, { damage }) => sum + damage, 0)).toBe(sides.player.done);
    }
  });

  it('never blames bad luck for damage that was more than needed', () => {
    const giant = { ...testCatalogue, weapons: testCatalogue.weapons.map((weapon) => ({ ...weapon, damage: 1_000 })) };
    const { sides } = reportBattle(fight(setup({ distance: 100 }), giant), giant);
    const wasted = sides.player.lost.wasted + sides.enemy.lost.wasted;
    expect(wasted).toBeGreaterThan(500);
    const hits = sides.player.weapons.reduce((sum, weapon) => sum + weapon.hits, 0);
    expect(sides.player.done + sides.player.lost.wasted).toBe(hits * 1_000);
  });

  it('lists each kind of weapon once, with its count', () => {
    const { sides } = reportBattle(fight(setup({}), testCatalogue), testCatalogue);
    expect(sides.player.weapons).toHaveLength(1);
    expect(sides.player.weapons[0]).toMatchObject({ count: 2 });
  });

  it('names no cause for a draw', () => {
    const popgun = testFighter({ torso: ['popgun'] });
    const result = fight(setup({ player: popgun, enemy: popgun }), testCatalogue);
    expect(reportBattle(result, testCatalogue).cause).toBeNull();
  });
});

describe('the cause of a loss', () => {
  it('is range, when the weapons never reached', () => {
    expect(usualCause({ player: testFighter({ torso: ['shotgun', 'shotgun'] }, { range: 500 }) })).toBe('range');
  });

  it('is shutting down, when the mech overheats', () => {
    const hot = testFighter({ torso: ['laser', 'laser'], leftArm: ['laser'] }, { heat: 200 });
    expect(usualCause({ player: hot, enemy: testFighter({ ...cannons, torso: ['cannon'] }) })).toBe('shutDown');
  });

  it('is holding fire, when the heat order is too careful', () => {
    const careful = testFighter({ torso: ['laser', 'laser'], leftArm: ['laser'] }, { heat: 10 });
    expect(usualCause({ player: careful, enemy: testFighter({ ...cannons, torso: ['cannon'] }) })).toBe('heat');
  });

  it('is firepower, when the enemy brought more guns', () => {
    expect(usualCause({ enemy: testFighter({ ...cannons, torso: ['cannon', 'cannon', 'cannon'] }) })).toBe('guns');
  });

  it('is armour, when the enemy brought more of it', () => {
    const thin = testFighter(cannons, {}, { head: 0, torso: 0, leftArm: 0, rightArm: 0, legs: 0 });
    expect(usualCause({ player: thin })).toBe('armour');
  });
});

describe('counting wins', () => {
  it('gives the same answer every time, and rises for a better mech', () => {
    const plain = countWins(setup({}), testCatalogue);
    expect(countWins(setup({ seed: 99 }), testCatalogue)).toBe(plain);
    expect(countWins(setup({ player: testFighter({ ...cannons, torso: ['cannon'] }) }), testCatalogue)).toBeGreaterThan(plain);
  });
});
