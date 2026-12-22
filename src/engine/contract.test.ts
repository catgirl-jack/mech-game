import { expect, it } from 'vitest';
import type { Contract } from '../content/schema';
import { checkEntry } from './contract';
import { testCatalogue, testFighter } from './testing';

it('allows a mech up to the weight limit, and says why a heavier one is refused', () => {
  const { build } = testFighter({ torso: ['cannon'] });
  const contract = (weightLimit: number) => ({ weightLimit }) as Contract;
  expect(checkEntry(build, contract(40_000), testCatalogue)).toEqual([]);
  expect(checkEntry(build, contract(39_999), testCatalogue)).toEqual([
    'Test Frame is too heavy for this contract: a 40 t mech, 39.999 t allowed.',
  ]);
});
