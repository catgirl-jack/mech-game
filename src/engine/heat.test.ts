import { describe, expect, it } from 'vitest';
import { endRound, isHot } from './heat';
import { explain } from './stat';

const round = { heat: 10, limit: 40, cooling: 8, fired: [{ label: 'Laser', value: 12 }], shutDown: false };

describe('heat', () => {
  it('adds what was fired, takes off cooling and shows both', () => {
    const { heat, shutDown } = endRound(round);
    expect(heat.value).toBe(14);
    expect(shutDown).toBe(false);
    expect(explain(heat)).toBe('Heat: 10 (Already hot) + 12 (Laser) + -8 (Cooling) = 14 of 40');
  });

  it('never falls below zero, and says how much cooling was spare', () => {
    const { heat } = endRound({ ...round, heat: 3, fired: [] });
    expect(heat.value).toBe(0);
    expect(heat.parts.at(-1)).toEqual({ label: 'Cooling', value: -3, working: '8 available' });
  });

  it('shuts the mech down only when it goes over the limit', () => {
    const firing = (value: number) => endRound({ ...round, fired: [{ label: 'Laser', value }] });
    expect(firing(38)).toMatchObject({ heat: { value: 40 }, shutDown: false });
    expect(firing(39)).toMatchObject({ heat: { value: 41 }, shutDown: true });
  });

  it('restarts at 40% of the limit, and not before', () => {
    const cooling = (heat: number) => endRound({ ...round, heat, fired: [], shutDown: true });
    expect(cooling(25)).toMatchObject({ heat: { value: 17 }, shutDown: true });
    expect(cooling(24)).toMatchObject({ heat: { value: 16 }, shutDown: false });
  });

  it('always recovers in the end', () => {
    let state = { heat: 500, shutDown: true };
    let rounds = 0;
    while (state.shutDown) {
      const next = endRound({ ...round, cooling: 1, fired: [], ...state });
      state = { heat: next.heat.value, shutDown: next.shutDown };
      rounds += 1;
    }
    expect(rounds).toBe(484);
  });

  it('makes a mech run hot from half its limit', () => {
    expect([isHot(19, 40), isHot(20, 40), isHot(20, 41)]).toEqual([false, true, true]);
  });
});
