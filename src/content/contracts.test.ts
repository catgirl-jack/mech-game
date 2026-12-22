import { describe, expect, it } from 'vitest';
import { checkBuild, type Build } from '../engine/build';
import { fight, type Fighter } from '../engine/fight';
import { checkOrders, type Orders } from '../engine/orders';
import { chassis, contracts, systems, weapons } from './index';

const catalogue = { chassis, systems, weapons };
const FIGHTS = 150;

/** One mech built to beat each enemy. If a change to the numbers breaks one, look at the balance again. */
const answer = (
  id: string,
  [head, torso, arms, legs]: [number, number, number, number],
  equipment: Partial<Build['equipment']>,
  orders: Partial<Orders>,
): Fighter => ({
  name: 'Answer',
  build: {
    chassis: id,
    armour: { head, torso, leftArm: arms, rightArm: arms, legs },
    equipment: { head: [], torso: [], leftArm: [], rightArm: [], legs: [], ...equipment },
  },
  orders: { range: 300, aim: 'any', heat: 100, retreat: 0, ...orders },
});
const answers: Record<string, Fighter> = {
  // It overheats, so outlast it with weapons that stay cool.
  'night-kiln': answer(
    'drover',
    [20, 80, 40, 61],
    {
      torso: ['scattergun', 'scattergun', 'scattergun', 'scattergun'],
      leftArm: ['scattergun'],
      rightArm: ['scattergun'],
    },
    { range: 100, aim: 'legs' },
  ),
  // Its mortars cannot aim up close, and its scattergun cannot reach far. Fight in between.
  'old-wall': answer(
    'drover',
    [20, 80, 40, 60],
    {
      torso: ['rocket-rack', 'rocket-rack', 'heat-sink', 'heat-sink'],
      leftArm: ['rocket-rack', 'heat-sink'],
      rightArm: ['rocket-rack', 'heat-sink'],
    },
    { range: 250 },
  ),
  // It has to come to you, so hit it hard on the way in.
  'scrap-dogs': answer('tinker', [15, 45, 21, 36], { leftArm: ['slug-cannon'], rightArm: ['slug-cannon'] }, { range: 600 }),
  // It keeps its distance, so out-range it with weapons that make little heat.
  'toll-tower': answer('tinker', [16, 45, 21, 36], { leftArm: ['mortar'], rightArm: ['mortar'] }, { range: 450 }),
  // A tiny mech with one long beam can stay out of reach.
  gatehouse: answer(
    'tinker',
    [18, 50, 24, 40],
    { torso: ['long-beam', 'heat-sink', 'heat-sink'] },
    { range: 850, aim: 'torso' },
  ),
};

const winRate = (player: Fighter, index: number) => {
  const contract = contracts[index];
  if (!contract) throw new Error('No such contract');
  let wins = 0;
  for (let seed = 0; seed < FIGHTS; seed += 1) {
    if (fight({ seed, distance: contract.distance, player, enemy: contract.enemy }, catalogue).winner === 'player') wins += 1;
  }
  return wins / FIGHTS;
};
const frame = (id: string) => chassis.find((entry) => entry.id === id);

it('no single answer beats every enemy', () => {
  for (const fighter of Object.values(answers)) {
    const rates = contracts.map((_, index) => winRate(fighter, index));
    expect(Math.min(...rates)).toBeLessThan(0.5);
  }
});

describe.each(contracts.map((contract, index) => ({ ...contract, index })))('$name', ({ id, enemy, weightLimit, index }) => {
  it('has a legal enemy within its own weight limit', () => {
    expect(checkBuild(enemy.build, catalogue).problems).toEqual([]);
    expect(checkOrders(enemy.orders)).toEqual([]);
    expect(frame(enemy.build.chassis)?.maxWeight).toBeLessThanOrEqual(weightLimit);
  });

  it('can be beaten by a legal mech, better than by any other enemy’s answer', () => {
    const rates = Object.entries(answers)
      .filter(([, { build }]) => (frame(build.chassis)?.maxWeight ?? Infinity) <= weightLimit)
      .map(([name, fighter]) => ({ name, rate: winRate(fighter, index) }))
      .sort((a, b) => b.rate - a.rate);
    expect(rates[0]?.name).toBe(id);
    expect(rates[0]?.rate).toBeGreaterThan(0.7);
  });
});
