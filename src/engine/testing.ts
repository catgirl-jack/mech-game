import type { Chassis, System, Weapon } from '../content/schema';
import { playOut } from './battle/ai';
import { startBattle, type Entrant } from './battle/battle';
import { readField } from './battle/field';
import type { Catalogue } from './build';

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
  range: 12,
  actions: 2,
  indirect: false,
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
    weapon({ id: 'rockets', damage: 3, shots: 6, minRange: 4, range: 16 }),
    weapon({ id: 'shotgun', damage: 4, shots: 5, range: 4 }),
    weapon({ id: 'popgun', damage: 1, heat: 0 }),
  ],
  systems: [system({ id: 'sink', cooling: 3 }), system({ id: 'generator', power: 5 })],
};

/** Two varied squads on a field with height, water and cover. */
const field = readField({
  id: 'yard',
  name: 'Yard',
  brief: 'For tests',
  tiles: ['..........', '..C..H..~.', '....K...~.', '.W......~.', '..........', '..........'],
  heights: ['0000000000', '0000000000', '0000000000', '0000011000', '0000022000', '0000000000'],
  starts: { player: [{ x: 0, y: 5 }, { x: 2, y: 5 }], enemy: [{ x: 7, y: 0 }, { x: 9, y: 0 }] },
});
const squad = (...arms: string[]): Entrant[] =>
  arms.map((arm) => ({
    name: `Mech with ${arm}`,
    build: {
      chassis: 'frame',
      armour: { head: 10, torso: 60, leftArm: 30, rightArm: 30, legs: 40 },
      equipment: { head: [], torso: ['laser', 'sink'], leftArm: ['cannon'], rightArm: [arm], legs: [] },
    },
  }));

/** A whole battle played by the computer, using every kind of roll. Tests compare it between machines. */
export function sampleBattle(seed: number) {
  const { mechs, round, winner, attacks } = playOut(
    startBattle({ field, seed, player: squad('rockets', 'shotgun'), enemy: squad('cannon', 'rockets') }, testCatalogue),
  );
  return { mechs, round, winner, attacks };
}
