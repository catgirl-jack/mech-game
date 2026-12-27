import type { Chassis, System, Weapon } from '../content/schema';
import type { Build, Catalogue } from './build';
import { fight, type Fighter } from './fight';
import { DEFAULT_ORDERS, type Orders } from './orders';

/** Made-up parts for tests, so that changing the real content never breaks a test of the rules. */
const chassis: Chassis = {
  id: 'frame',
  name: 'Test Frame',
  weightClass: 'medium',
  maxWeight: 40_000,
  frameWeight: 10_000,
  power: 20,
  cooling: 10,
  heatLimit: 40,
  drive: 4_000,
  cost: 0,
  space: { head: 1, torso: 8, leftArm: 6, rightArm: 6, legs: 4 },
  maxArmour: { head: 15, torso: 80, leftArm: 40, rightArm: 40, legs: 60 },
  structure: { head: 8, torso: 40, leftArm: 20, rightArm: 20, legs: 30 },
};
const weapon = (change: Partial<Weapon> & { id: string }): Weapon => ({
  name: change.id,
  type: 'ballistic',
  weight: 2_000,
  space: 2,
  heat: 3,
  power: 1,
  cost: 0,
  damage: 10,
  shots: 1,
  accuracy: 75,
  minRange: 0,
  range: 600,
  battle: { damage: 10, shots: 1, accuracy: 75, minRange: 0, range: 12, actions: 2, indirect: false },
  ...change,
});
const system = (change: Partial<System> & { id: string }): System => ({
  name: change.id,
  weight: 1_000,
  space: 1,
  cooling: 0,
  power: 0,
  cost: 0,
  ...change,
});

export const testCatalogue: Catalogue = {
  chassis: [chassis],
  weapons: [
    weapon({ id: 'cannon' }),
    weapon({ id: 'laser', heat: 15, power: 5, damage: 14 }),
    weapon({ id: 'rockets', damage: 3, shots: 6, minRange: 200, range: 800 }),
    weapon({ id: 'shotgun', damage: 4, shots: 5, range: 150 }),
    weapon({ id: 'popgun', damage: 1, heat: 0 }),
  ],
  systems: [system({ id: 'sink', cooling: 3 }), system({ id: 'generator', power: 5 })],
};

export function testFighter(
  equipment: Partial<Build['equipment']>,
  orders: Partial<Orders> = {},
  armour: Partial<Build['armour']> = {},
): Fighter {
  return {
    name: 'Tester',
    build: {
      chassis: 'frame',
      armour: { head: 10, torso: 60, leftArm: 30, rightArm: 30, legs: 40, ...armour },
      equipment: { head: [], torso: [], leftArm: [], rightArm: [], legs: [], ...equipment },
    },
    orders: { ...DEFAULT_ORDERS, ...orders },
  };
}

/** A varied fight that uses every kind of roll. Tests compare it between machines. */
export const sampleFight = (seed: number) =>
  fight(
    {
      seed,
      distance: 700,
      player: testFighter({ torso: ['sink', 'laser'], leftArm: ['cannon'], rightArm: ['rockets'] }, { heat: 150 }),
      enemy: testFighter({ torso: ['laser'], leftArm: ['shotgun'], rightArm: ['cannon'] }, { range: 100, aim: 'legs' }),
    },
    testCatalogue,
  );
