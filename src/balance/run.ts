import { chassis, contracts, systems, weapons } from '../content';
import { LOCATIONS, type Chassis } from '../content/schema';
import { checkBuild } from '../engine/build';
import type { Fighter } from '../engine/fight';
import { DEFAULT_ORDERS } from '../engine/orders';
import { createRandom } from '../engine/random';
import { startingBuild } from '../ui/lab/builds';
import { describe, findBest, randomFighter, winRate } from './search';

const catalogue = { chassis, systems, weapons };
const percent = (rate: number) => `${Math.round(rate * 100)}%`.padStart(4);
const print = (line = '') => console.log(line);
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

function sample(frame: Chassis, count: number, seed: number): Fighter[] {
  const dice = createRandom(seed, frame.id);
  const found: Fighter[] = [];
  while (found.length < count) {
    const fighter = randomFighter(dice, frame, catalogue);
    if (checkBuild(fighter.build, catalogue).legal) found.push(fighter);
  }
  return found;
}

/** Every sampled mech fights every other of the same chassis, from three starting distances. */
function roundRobin(field: readonly Fighter[]) {
  return field
    .map((fighter, index) => ({
      fighter,
      rate: mean(
        field.flatMap((rival, other) =>
          other === index ? [] : [300, 600, 900].map((distance) => winRate(fighter, rival, distance, 2, catalogue, distance + other)),
        ),
      ),
    }))
    .sort((a, b) => b.rate - a.rate);
}

print('# Balance run');
print('\n## Equal-weight fights');
print('Random mechs are sampled, and the better half of them then fight each other.');
for (const frame of chassis) {
  const field = roundRobin(sample(frame, 80, 1)).slice(0, 40).map(({ fighter }) => fighter);
  const ranked = roundRobin(field);
  print(`\n### ${frame.name}`);
  for (const { fighter, rate } of ranked.slice(0, 5)) print(`${percent(rate)}  ${describe(fighter, catalogue)}`);
  print('Average win rate of mechs carrying each weapon:');
  for (const weapon of weapons) {
    const rates = ranked
      .filter(({ fighter }) => LOCATIONS.some((location) => fighter.build.equipment[location].includes(weapon.id)))
      .map(({ rate }) => rate);
    print(`${rates.length > 0 ? percent(mean(rates)) : '   -'}  ${weapon.name} (${rates.length} mechs)`);
  }
}

print('\n## Contracts');
for (const { name, enemy, distance, weightLimit } of contracts) {
  print(`\n### ${name}`);
  print(`Enemy: ${describe(enemy, catalogue)}`);
  for (const frame of chassis.filter(({ maxWeight }) => maxWeight <= weightLimit)) {
    const starter: Fighter = { name: 'Starter', build: startingBuild(frame.id), orders: DEFAULT_ORDERS };
    const rates = sample(frame, 80, 2).map((fighter) => winRate(fighter, enemy, distance, 20, catalogue));
    print(
      `${frame.name.padEnd(10)} starting mech ${percent(winRate(starter, enemy, distance, 200, catalogue))}, average random mech ${percent(mean(rates))}`,
    );
  }
  print('Best found:');
  for (const { fighter, rate } of findBest({ enemy, distance, weightLimit, catalogue, tries: 400 }).slice(0, 3)) {
    print(`${percent(rate)}  ${describe(fighter, catalogue)}`);
  }
}
