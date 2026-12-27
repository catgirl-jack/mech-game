import { describe, expect, it } from 'vitest';
import { LOCATIONS, type Weapon } from '../content/schema';
import { hitChance, hitLocation, HIT_TABLE, type Aim, type Shot } from './hit';
import { createRandom } from './random';

const weapon: Weapon = {
  id: 'gun',
  name: 'Gun',
  type: 'ballistic',
  weight: 1,
  space: 1,
  heat: 0,
  power: 0,
  cost: 0,
  damage: 10,
  shots: 1,
  accuracy: 70,
  minRange: 100,
  range: 600,
  battle: { damage: 10, shots: 1, accuracy: 75, minRange: 0, range: 12, actions: 2, indirect: false },
};
const shot: Shot = { weapon, distance: 300, aim: 'any', targetSpeed: 0, targetShutDown: false, hot: false };
const chance = (change: Partial<Shot>) => hitChance({ ...shot, ...change })?.value;

describe('chance to hit', () => {
  it.each<[string, Partial<Shot>, number]>([
    ['is the weapon accuracy up to half range', {}, 70],
    ['falls by half the penalty three quarters of the way out', { distance: 450 }, 55],
    ['falls by the full penalty at the furthest reach', { distance: 600 }, 40],
    ['drops when too close', { distance: 99 }, 30],
    ['does not drop at the closest good range', { distance: 100 }, 70],
    ['drops 1% for each 10 m the target moves', { targetSpeed: 129 }, 58],
    ['drops no more than 25% for movement', { targetSpeed: 900 }, 45],
    ['rises when the target is shut down, however fast it was', { targetShutDown: true, targetSpeed: 900 }, 95],
    ['drops for an aimed shot', { aim: 'legs' }, 58],
    ['drops when running hot', { hot: true }, 60],
    ['never falls below 5%', { distance: 99, targetSpeed: 900, aim: 'legs', hot: true }, 5],
  ])('%s', (_name, change, expected) => {
    expect(chance(change)).toBe(expected);
  });

  it('never rises above 95%', () => {
    expect(chance({ weapon: { ...weapon, accuracy: 90 }, targetShutDown: true })).toBe(95);
  });

  it('is nothing at all out of range', () => {
    expect(hitChance({ ...shot, distance: 601 })).toBeNull();
  });

  it('shows everything that changed it', () => {
    const stat = hitChance({ ...shot, distance: 600, targetSpeed: 900, aim: 'arms', hot: true });
    expect(stat?.parts.map(({ label, value }) => [label, value])).toEqual([
      ['Gun accuracy', 70],
      ['Long range', -30],
      ['Target moving', -25],
      ['Aimed shot', -12],
      ['Running hot', -10],
      ['Never below 5%', 12],
    ]);
  });
});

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
