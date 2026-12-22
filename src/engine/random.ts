/**
 * A seeded random generator (sfc32). The same seed always gives the same numbers, because it uses only
 * 32-bit whole-number operations, which JavaScript defines exactly.
 */
export interface Random {
  /** A whole number from min to max, including both. Every value is equally likely. */
  int(min: number, max: number): number;
  /** True with the given chance, as a whole percentage from 0 to 100. */
  chance(percent: number): boolean;
}

const RANGE = 2 ** 32;

/** Turns a seed and a stream name into a starting number (FNV-1a, then a mixing step for each output). */
function* startingNumbers(seed: number, stream: string) {
  let hash = 0x811c9dc5 ^ seed;
  // The separator keeps an empty stream name different from the bare seed.
  for (const character of `/${stream}`) hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 0x01000193);
  for (;;) {
    hash = (hash + 0x9e3779b9) | 0;
    let mixed = Math.imul(hash ^ (hash >>> 16), 0x21f0aaad);
    mixed = Math.imul(mixed ^ (mixed >>> 15), 0x735a2d97);
    yield mixed ^ (mixed >>> 15);
  }
}

export const isSeed = (seed: number) => Number.isInteger(seed) && seed >= 0 && seed < RANGE;

/**
 * Give each fighter its own stream. Then a change to one mech never alters the other one's rolls, and two
 * builds can be compared fairly on the same seed.
 */
export function createRandom(seed: number, stream = ''): Random {
  if (!isSeed(seed)) throw new RangeError(`A seed must be a whole number from 0 to ${RANGE - 1}, but is ${seed}`);

  const start = startingNumbers(seed, stream);
  let a = start.next().value as number;
  let b = start.next().value as number;
  let c = start.next().value as number;
  let counter = 1;

  function next() {
    const result = (((a + b) | 0) + counter) | 0;
    counter = (counter + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + result) | 0;
    return result >>> 0;
  }
  // The first few numbers still resemble the seed, so skip them.
  for (let skipped = 0; skipped < 12; skipped += 1) next();

  function int(min: number, max: number) {
    const size = max - min + 1;
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || size < 1 || size > RANGE) {
      throw new RangeError(`Cannot pick a whole number from ${min} to ${max}`);
    }
    // Rolling again above this limit stops low numbers coming up slightly more often.
    const limit = RANGE - (RANGE % size);
    let roll = next();
    while (roll >= limit) roll = next();
    return min + (roll % size);
  }

  function chance(percent: number) {
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      throw new RangeError(`A chance must be a whole percentage from 0 to 100, but is ${percent}`);
    }
    // Always rolls, even at 0 or 100, so that changing a chance never shifts the rolls after it.
    return int(1, 100) <= percent;
  }

  return { int, chance };
}
