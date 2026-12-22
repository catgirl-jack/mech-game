import { describe, expect, it } from 'vitest';
import { MAX_ROUNDS, runFight } from './clock';

const countdown = { step: (left: number) => left - 1, isOver: (left: number) => left <= 0 };

describe('fight clock', () => {
  it('records the start and every round, then stops when the fight is over', () => {
    expect(runFight(3, countdown)).toEqual({ states: [3, 2, 1, 0], rounds: 3, outOfTime: false });
  });

  it('numbers rounds from 1', () => {
    const seen: number[] = [];
    runFight<number>(2, {
      ...countdown,
      step: (left, round) => {
        seen.push(round);
        return left - 1;
      },
    });
    expect(seen).toEqual([1, 2]);
  });

  it('runs no rounds if the fight is already over', () => {
    expect(runFight(0, countdown)).toEqual({ states: [0], rounds: 0, outOfTime: false });
  });

  it('calls time on an endless fight, but not one won in the last round', () => {
    const endless = runFight(1, { step: (state) => state, isOver: () => false });
    expect(endless).toMatchObject({ rounds: MAX_ROUNDS, outOfTime: true });
    expect(runFight(MAX_ROUNDS, countdown)).toMatchObject({ rounds: MAX_ROUNDS, outOfTime: false });
    expect(() => runFight(1, { ...countdown, maxRounds: 0 })).toThrow(RangeError);
  });
});
