import { describe, expect, it } from 'vitest';
import { createRandom } from './random';

const rolls = (seed: number, stream = '', count = 1000) => {
  const random = createRandom(seed, stream);
  return Array.from({ length: count }, () => random.int(1, 100));
};

describe('random generator', () => {
  it('repeats exactly for the same seed', () => {
    expect(rolls(7)).toEqual(rolls(7));
  });

  it('never changes its sequence, because saved replays depend on it', () => {
    const plain = createRandom(12345);
    expect(Array.from({ length: 8 }, () => plain.int(1, 1000))).toEqual([836, 230, 146, 337, 868, 38, 794, 71]);
    const left = createRandom(12345, 'left');
    expect(Array.from({ length: 4 }, () => left.int(1, 1000))).toEqual([652, 757, 786, 709]);
  });

  it('differs between seeds and between streams', () => {
    const all = [rolls(7), rolls(8), rolls(0), rolls(2 ** 32 - 1), rolls(7, 'left'), rolls(7, 'right')];
    expect(new Set(all.map(String)).size).toBe(all.length);
  });

  it('spreads evenly, including between neighbouring seeds', () => {
    // 200,000 rolls of a six-sided die. Chi-squared with 5 degrees of freedom passes 25.7 once in 10,000 tries.
    const spread = (next: (index: number) => number) => {
      const counts = [0, 0, 0, 0, 0, 0];
      for (let index = 0; index < 200_000; index += 1) {
        const face = next(index) - 1;
        counts[face] = (counts[face] ?? 0) + 1;
      }
      const expected = 200_000 / 6;
      return counts.reduce((total, count) => total + (count - expected) ** 2 / expected, 0);
    };
    const random = createRandom(1);
    expect(spread(() => random.int(1, 6))).toBeLessThan(25.7);
    expect(spread((seed) => createRandom(seed).int(1, 6))).toBeLessThan(25.7);
  });

  it('reaches both ends of a range and never leaves it', () => {
    const random = createRandom(3);
    const seen = new Set(Array.from({ length: 500 }, () => random.int(-2, 2)));
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
    expect(random.int(5, 5)).toBe(5);
    expect(random.int(0, 2 ** 32 - 1)).toBeGreaterThanOrEqual(0);
  });

  it('treats 0% as never and 100% as always, using one roll each time', () => {
    const [never, always, plain] = [createRandom(9), createRandom(9), createRandom(9)];
    for (let index = 0; index < 500; index += 1) {
      expect(never.chance(0)).toBe(false);
      expect(always.chance(100)).toBe(true);
      plain.int(1, 100);
    }
    const next = plain.int(1, 1_000_000);
    expect(never.int(1, 1_000_000)).toBe(next);
    expect(always.int(1, 1_000_000)).toBe(next);
  });

  it('refuses inputs that would hide a mistake', () => {
    const random = createRandom(1);
    for (const seed of [-1, 1.5, NaN, 2 ** 32]) expect(() => createRandom(seed)).toThrow(RangeError);
    expect(() => random.int(2, 1)).toThrow(RangeError);
    expect(() => random.int(0.5, 2)).toThrow(RangeError);
    expect(() => random.int(0, 2 ** 32)).toThrow(RangeError);
    for (const percent of [-1, 101, 50.5, NaN]) expect(() => random.chance(percent)).toThrow(RangeError);
  });
});
