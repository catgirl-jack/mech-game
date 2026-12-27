import { chassis, fields, missions, systems, weapons } from '../content';
import { playOut } from '../engine/battle/ai';
import { startBattle, strength } from '../engine/battle/battle';
import { startingBuild } from '../ui/lab/builds';

const catalogue = { chassis, systems, weapons };
const BATTLES = Number(process.env.BATTLES ?? 60);

/** Plays every pair of starting mechs against every mission, with the computer on both sides. */
for (const mission of missions) {
  const field = fields.find(({ id }) => id === mission.field);
  if (!field) throw new Error(`Mission "${mission.id}" has no field called "${mission.field}"`);
  console.log(`\n### ${mission.name}`);
  for (const first of chassis) {
    for (const second of chassis.slice(chassis.indexOf(first))) {
      if (first.maxWeight + second.maxWeight > mission.weightLimit) continue;
      let [wins, draws, rounds, left] = [0, 0, 0, 0];
      const began = performance.now();
      for (let seed = 1; seed <= BATTLES; seed += 1) {
        const player = [first, second].map(({ id, name }) => ({ name, build: startingBuild(id) }));
        const end = playOut(startBattle({ field, seed, player, enemy: mission.enemy }, catalogue));
        if (end.winner === 'player') wins += 1;
        if (end.winner === 'draw') draws += 1;
        rounds += end.round;
        left += end.mechs.filter(({ side }) => side === 'player').reduce((sum, mech) => sum + strength(mech), 0);
      }
      const each = (value: number) => (value / BATTLES).toFixed(1);
      console.log(
        `${first.name.padEnd(10)} ${second.name.padEnd(10)} wins ${String(Math.round((wins * 100) / BATTLES)).padStart(3)}%, draws ${draws}, ${each(rounds)} rounds, strength left ${each(left)}, ${each(performance.now() - began)} ms a battle`,
      );
    }
  }
}
