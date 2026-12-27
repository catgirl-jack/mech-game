import { describe, expect, it } from 'vitest';
import type { Chassis, System, Weapon } from '../content/schema';
import { checkBuild, type Build, type BuildReport, type Catalogue } from './build';
import { explain, type Stat } from './stat';

const frame: Chassis = {
  id: 'frame',
  name: 'Test Frame',
  weightClass: 'medium',
  maxWeight: 20_000,
  frameWeight: 6_000,
  power: 10,
  cooling: 5,
  heatLimit: 40,
  drive: 2_000,
  cost: 100_000,
  space: { head: 1, torso: 6, leftArm: 4, rightArm: 4, legs: 2 },
  maxArmour: { head: 10, torso: 50, leftArm: 25, rightArm: 25, legs: 40 },
  structure: { head: 5, torso: 40, leftArm: 20, rightArm: 20, legs: 30 },
};
const cannon: Weapon = {
  id: 'cannon',
  name: 'Cannon',
  type: 'ballistic',
  weight: 3_000,
  space: 2,
  heat: 4,
  power: 3,
  cost: 40_000,
  damage: 10,
  shots: 1,
  accuracy: 70,
  minRange: 0,
  range: 500,
  battle: { damage: 10, shots: 1, accuracy: 75, minRange: 0, range: 12, actions: 2, indirect: false },
};
const sink: System = { id: 'sink', name: 'Heat Sink', weight: 500, space: 1, cooling: 2, power: 0, cost: 2_000 };
const generator: System = { ...sink, id: 'generator', name: 'Generator', cooling: 0, power: 5 };
const catalogue: Catalogue = { chassis: [frame], weapons: [cannon], systems: [sink, generator] };

const plain: Build = {
  chassis: 'frame',
  armour: { head: 5, torso: 40, leftArm: 20, rightArm: 20, legs: 30 },
  equipment: { head: [], torso: ['sink', 'sink'], leftArm: ['cannon'], rightArm: ['cannon'], legs: [] },
};
const fitted = (equipment: Partial<Build['equipment']>, armour: Partial<Build['armour']> = {}): Build => ({
  ...plain,
  equipment: { ...plain.equipment, ...equipment },
  armour: { ...plain.armour, ...armour },
});
const report = (build: Build) => {
  const result = checkBuild(build, catalogue);
  if (!result.report) throw new Error(result.problems.join());
  return result.report;
};
const everyStat = ({ weight, power, space, armour, heat, cooling, speed, cost }: BuildReport): Stat[] => [
  ...[weight, power, ...Object.values(space), ...Object.values(armour)].flatMap(({ used, limit }) => [used, limit]),
  ...[heat, cooling, speed, cost],
];

describe('a legal build', () => {
  it('adds up each limit by hand', () => {
    const result = checkBuild(plain, catalogue);
    expect(result).toMatchObject({ legal: true, problems: [] });
    const { weight, power, heat, cooling, cost, space } = report(plain);
    expect(weight.used.value).toBe(6_000 + 115 * 20 + 2 * 3_000 + 2 * 500);
    expect(power.used.value).toBe(6);
    expect(heat.value).toBe(8);
    expect(cooling.value).toBe(5 + 2 * 2);
    expect(cost.value).toBe(100_000 + 115 * 500 + 2 * 40_000 + 2 * 2_000);
    expect(space.torso.used.value).toBe(2);
  });

  it('is faster when it is lighter', () => {
    expect(explain(report(plain).speed)).toBe(
      'Speed: 130 (Test Frame, 2000 tonne-metres ÷ 15300 kg) = 130 m a round',
    );
    const stripped = fitted({}, { head: 0, torso: 0, leftArm: 0, rightArm: 0, legs: 0 });
    expect(report(stripped).speed.value).toBe(153);
  });

  it('shows the working for every stat, and the parts always match the total', () => {
    for (const stat of everyStat(report(plain))) {
      expect(stat.parts.reduce((sum, part) => sum + part.value, 0)).toBe(stat.value);
    }
    expect(explain(report(plain).weight.used)).toBe(
      'Weight: 6000 (Test Frame frame) + 2300 (Armour, 115 points × 20 kg) + 1000 (Heat Sink, 2 × 500) + 6000 (Cannon, 2 × 3000) = 15300 kg',
    );
  });

  it('may make more heat than it can cool, because that is a choice', () => {
    const hot = fitted({ torso: ['cannon'] });
    expect(report(hot).heat.value).toBeGreaterThan(report(hot).cooling.value);
    expect(checkBuild(hot, catalogue).legal).toBe(true);
  });

  it('can sit exactly on a limit', () => {
    const exact = fitted({ leftArm: ['cannon', 'cannon'], torso: ['generator'] }, { torso: 50 });
    const { space, armour } = report(exact);
    expect(space.leftArm.used.value).toBe(space.leftArm.limit.value);
    expect(armour.torso.used.value).toBe(armour.torso.limit.value);
    expect(checkBuild(exact, catalogue).problems).toEqual([]);
  });
});

describe('an illegal build says why', () => {
  it.each([
    ['too little space', fitted({ head: ['cannon'], torso: [] }), ['Head space is over the limit by 1: 2 used, 1 allowed (slots).']],
    ['too much armour', fitted({}, { head: 11 }), ['Head armour is over the limit by 1: 11 used, 10 allowed (points).']],
    [
      'too little power',
      fitted({ torso: ['cannon', 'cannon'] }, { torso: 0, leftArm: 0, rightArm: 0, legs: 0 }),
      ['Power needed is over the limit by 2: 12 used, 10 allowed (power).'],
    ],
    ['no weapons', fitted({ leftArm: [], rightArm: [] }), ['The mech has no weapons. Fit at least one.']],
  ])('%s', (_name, build, problems) => {
    expect(checkBuild(build, catalogue).problems).toEqual(problems);
  });

  it('too heavy, by one kilogram', () => {
    const limited = { ...catalogue, chassis: [{ ...frame, maxWeight: 15_299 }] };
    expect(checkBuild(plain, limited).problems).toEqual(['Weight is over the limit by 1: 15300 used, 15299 allowed (kg).']);
  });

  it('lists every problem at once', () => {
    expect(checkBuild(fitted({ head: ['cannon'] }, { head: 99 }), catalogue).problems).toEqual([
      'Weight is over the limit by 180: 20180 used, 20000 allowed (kg).',
      'Head space is over the limit by 1: 2 used, 1 allowed (slots).',
      'Head armour is over the limit by 89: 99 used, 10 allowed (points).',
    ]);
  });

  it('with unknown parts or impossible armour, without guessing at the stats', () => {
    const bad = checkBuild(fitted({ legs: ['laser'] }, { head: -1, legs: 1.5 }), catalogue);
    expect(bad).toEqual({
      legal: false,
      report: null,
      problems: [
        'Head armour must be a whole number, 0 or more, but is -1.',
        'Legs armour must be a whole number, 0 or more, but is 1.5.',
        'Legs has an unknown item called "laser".',
      ],
    });
    expect(checkBuild({ ...plain, chassis: 'nope' }, catalogue).problems).toEqual([
      'There is no chassis called "nope".',
    ]);
    expect(checkBuild(fitted({ legs: Array<string>(41).fill('sink') }), catalogue).problems).toEqual([
      'Legs lists 41 items. The most is 40.',
    ]);
    const missing = { ...plain.equipment, legs: undefined } as unknown as Build['equipment'];
    expect(checkBuild({ ...plain, equipment: missing }, catalogue).problems).toEqual([
      'Legs has no list of equipment.',
    ]);
  });
});
