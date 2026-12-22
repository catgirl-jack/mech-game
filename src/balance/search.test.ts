import { expect, it } from 'vitest';
import { chassis, contracts, systems, weapons } from '../content';
import { checkBuild } from '../engine/build';
import { checkOrders } from '../engine/orders';
import { createRandom } from '../engine/random';
import { describe as describeMech, findBest, randomFighter, winRate } from './search';

const catalogue = { chassis, systems, weapons };

it('samples mostly legal mechs that use every weapon', () => {
  const dice = createRandom(1);
  let legal = 0;
  const used = new Set<string>();
  for (let index = 0; index < 300; index += 1) {
    const { build, orders } = randomFighter(dice, chassis[index % chassis.length] as (typeof chassis)[number], catalogue);
    expect(checkOrders(orders)).toEqual([]);
    if (checkBuild(build, catalogue).legal) legal += 1;
    Object.values(build.equipment).flat().forEach((id) => used.add(id));
  }
  expect(legal).toBeGreaterThan(250);
  for (const { id } of weapons) expect(used).toContain(id);
});

it('finds better mechs than it started with, and the same ones every time', () => {
  const [contract] = contracts;
  if (!contract) throw new Error('There are no contracts');
  const options = { ...contract, catalogue, tries: 40 };
  const best = findBest(options);
  expect(findBest(options)).toEqual(best);
  const frame = chassis.find(({ id }) => id === 'drover') as (typeof chassis)[number];
  const plain = randomFighter(createRandom(3), frame, catalogue);
  expect(best[0]?.rate).toBeGreaterThan(winRate(plain, contract.enemy, contract.distance, 50, catalogue));
  expect(describeMech(contract.enemy, catalogue)).toContain('Drover: 8 Cutter');
}, 30_000);
