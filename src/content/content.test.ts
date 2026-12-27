import { describe, expect, it } from 'vitest';
import chassisData from './chassis.json';
import contractData from './contracts.json';
import { checkChassis, checkContracts, checkSharedIds, checkSystems, checkWeapons } from './schema';
import systemData from './systems.json';
import weaponData from './weapons.json';

const weapon = {
  id: 'test-cannon',
  name: 'Test Cannon',
  type: 'ballistic',
  weight: 4000,
  space: 3,
  heat: 4,
  power: 2,
  cost: 90000,
  damage: 12,
  shots: 1,
  accuracy: 70,
  minRange: 0,
  range: 600,
  battle: { damage: 10, shots: 1, accuracy: 75, minRange: 0, range: 12, actions: 2, indirect: false },
};
const locations = { head: 1, torso: 10, leftArm: 6, rightArm: 6, legs: 4 };
const chassis = {
  id: 'test-frame',
  name: 'Test Frame',
  weightClass: 'medium',
  maxWeight: 45000,
  frameWeight: 9000,
  power: 40,
  cooling: 10,
  heatLimit: 40,
  drive: 4500,
  cost: 1200000,
  space: locations,
  maxArmour: { head: 10, torso: 60, leftArm: 30, rightArm: 30, legs: 50 },
  structure: { head: 5, torso: 40, leftArm: 20, rightArm: 20, legs: 30 },
};
const without = (entry: object, field: string) =>
  Object.fromEntries(Object.entries(entry).filter(([key]) => key !== field));

describe('the real content files', () => {
  it('are valid', () => {
    expect([
      ...checkWeapons(weaponData),
      ...checkSystems(systemData),
      ...checkSharedIds(weaponData, systemData),
      ...checkChassis(chassisData),
      ...checkContracts(contractData),
    ]).toEqual([]);
  });
});

describe('the content checker', () => {
  it('accepts valid entries', () => {
    expect(checkWeapons([weapon, { ...weapon, id: 'other', name: 'Other' }])).toEqual([]);
    expect(checkChassis([chassis])).toEqual([]);
  });

  it.each([
    ['a negative value', { ...weapon, heat: -1 }, 'heat must be a whole number from 0 to 1000, but is -1'],
    ['a fraction', { ...weapon, damage: 2.5 }, 'damage must be a whole number from 1 to 10000, but is 2.5'],
    ['a number written as text', { ...weapon, weight: '4000' }, 'weight must be a whole number from 1 to 50000, but is "4000"'],
    ['a missing value', without(weapon, 'range'), 'range must be a whole number from 1 to 5000, but is nothing'],
    ['an unknown type', { ...weapon, type: 'magic' }, 'type must be one of energy, ballistic, missile, but is "magic"'],
    ['a misspelt field', { ...weapon, wieght: 1 }, 'wieght is not a known field'],
  ])('names the weapon and value for %s', (_name, entry, problem) => {
    expect(checkWeapons([entry])).toEqual([`weapon "test-cannon": ${problem}`]);
  });

  it('checks each location of a chassis', () => {
    expect(checkChassis([{ ...chassis, space: without(locations, 'legs') }])).toEqual([
      'chassis "test-frame": space.legs must be a whole number from 0 to 40, but is nothing',
    ]);
    expect(checkChassis([{ ...chassis, space: 5 }])).toEqual([
      'chassis "test-frame": space must be a group of values, but is 5',
    ]);
  });

  it('rejects a system that does nothing', () => {
    const sink = { id: 'test-sink', name: 'Test Sink', weight: 1000, space: 1, cooling: 3, power: 0, cost: 2000 };
    expect(checkSystems([sink])).toEqual([]);
    expect(checkSystems([{ ...sink, cooling: 0 }])).toEqual([
      'system "test-sink": it does nothing, because cooling and power are both 0',
    ]);
  });

  it('rejects an id used by both a weapon and a system', () => {
    expect(checkSharedIds([weapon], [{ id: 'other' }])).toEqual([]);
    expect(checkSharedIds([weapon], [{ id: 'test-cannon' }])).toEqual([
      'system "test-cannon": id "test-cannon" is already used by a weapon',
    ]);
  });

  it('rejects a frame that leaves no weight for equipment', () => {
    expect(checkChassis([{ ...chassis, frameWeight: 45000 }])).toEqual([
      'chassis "test-frame": frameWeight 45000 must be less than maxWeight 45000',
    ]);
  });

  it('rejects a weapon that cannot fire at any range', () => {
    expect(checkWeapons([{ ...weapon, minRange: 600 }])).toEqual([
      'weapon "test-cannon": minRange 600 must be less than range 600',
    ]);
  });

  it('rejects a chassis in the wrong weight class', () => {
    expect(checkChassis([{ ...chassis, weightClass: 'light' }])).toEqual([
      'chassis "test-frame": maxWeight 45000 is a medium mech, not "light"',
    ]);
    expect(checkChassis([{ ...chassis, maxWeight: 90000 }])[0]).toContain('too heavy for any class');
  });

  it('names the exact place in a contract', () => {
    const [first] = structuredClone(contractData) as unknown[] as { enemy: { build: { equipment: { legs: unknown } } } }[];
    if (!first) throw new Error('There are no contracts');
    first.enemy.build.equipment.legs = ['Heat Sink'];
    expect(checkContracts([first])).toEqual([
      'contract "night-kiln": enemy.build.equipment.legs must be a list of ids, but is ["Heat Sink"]',
    ]);
  });

  it('rejects repeated ids and names', () => {
    expect(checkWeapons([weapon, weapon])).toEqual([
      'weapon "test-cannon": id "test-cannon" is already used',
      'weapon "test-cannon": name "Test Cannon" is already used',
    ]);
  });

  it('treats names that differ only by capitals as the same', () => {
    expect(checkWeapons([weapon, { ...weapon, id: 'other', name: 'TEST CANNON' }])).toEqual([
      'weapon "other": name "TEST CANNON" is already used',
    ]);
  });

  it('reports anything that is not an entry or a list', () => {
    expect(checkWeapons({})).toEqual(['weapon: must be a list, but is {}']);
    expect(checkWeapons([null])).toEqual(['weapon entry 1: must be a group of values, but is null']);
    expect(checkWeapons([without(weapon, 'id')])[0]).toContain('weapon entry 1: id must be lowercase');
  });
});
