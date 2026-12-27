import { expect, it } from 'vitest';
import { isHot } from './heat';

it('makes a mech run hot from half its limit', () => {
  expect([isHot(19, 40), isHot(20, 40), isHot(20, 41)]).toEqual([false, true, true]);
});
