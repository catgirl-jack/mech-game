import { describe, expect, it } from 'vitest';
import { LOCATIONS } from '../content/schema';
import { hitLocation, HIT_TABLE, type Aim } from './hit';
import { createRandom } from './random';

describe('where a hit lands', () => {
  const share = (aim: Aim) => {
    const dice = createRandom(5);
    const counts = Object.fromEntries(LOCATIONS.map((location) => [location, 0])) as typeof HIT_TABLE;
    for (let index = 0; index < 50_000; index += 1) counts[hitLocation(dice, aim)] += 1;
    return Object.fromEntries(Object.entries(counts).map(([location, count]) => [location, count / 500]));
  };

  it('follows a table that adds up to 100', () => {
    expect(Object.values(HIT_TABLE).reduce((sum, value) => sum + value)).toBe(100);
    for (const [location, percent] of Object.entries(share('any'))) {
      expect(Math.abs(percent - HIT_TABLE[location as keyof typeof HIT_TABLE])).toBeLessThan(1);
    }
  });

  it('favours the aimed location', () => {
    expect(share('legs').legs).toBeCloseTo(50 + 26 / 2, -0.5);
    expect(share('arms').leftArm).toBeCloseTo(25 + 16 / 2, -0.5);
  });
});
