import { runFight } from './clock';
import { createRandom } from './random';

/** A stand-in fight that uses every part of the generator and clock. Tests compare it between machines. */
export function sampleFight(seed: number) {
  const dice = { left: createRandom(seed, 'left'), right: createRandom(seed, 'right') };
  return runFight(
    { left: 200, right: 200 },
    {
      step: ({ left, right }) => ({
        left: left - (dice.right.chance(60) ? dice.right.int(5, 25) : 0),
        right: right - (dice.left.chance(60) ? dice.left.int(5, 25) : 0),
      }),
      isOver: ({ left, right }) => left <= 0 || right <= 0,
    },
  );
}
