import type { Location } from '../../content/schema';
import { LOCATION_NAMES } from '../../engine/build';
import type { Exit, FightSetup, FightState, Side, SideLog } from '../../engine/fight';
import type { Stat } from '../../engine/stat';
import { partLabel } from './parts';

export interface Line {
  text: string;
  /** The chance to hit, so that the reader can open its working. */
  chance?: Stat;
  important?: boolean;
}

const lower = (location: Location) => LOCATION_NAMES[location].toLowerCase();

const EXITS: Record<Exit, (name: string) => string> = {
  torso: (name) => `${name} falls. Its torso is destroyed.`,
  head: (name) => `${name} falls. Its head is destroyed.`,
  escaped: (name) => `${name} gets away.`,
  surrendered: (name) => `${name} surrenders. It can neither walk nor fire.`,
};

/** Turns one side's round into sentences, in the order things happened. */
export function describeSide(side: Side, setup: FightSetup, before: FightState, after: FightState): Line[] {
  const log = after.log?.[side];
  if (!log) return [];
  const lines: Line[] = [];

  if (log.wasShutDown) lines.push({ text: 'Shut down. It cannot move or fire.', important: true });
  else if (log.withdrawing) lines.push({ text: 'Withdrawing, so it holds its fire.', important: true });
  if (log.moved > 0) lines.push({ text: `Moves ${log.moved} m closer.` });
  if (log.moved < 0) lines.push({ text: `Backs away ${-log.moved} m.` });

  lines.push(...describeShots(log, setup[side === 'player' ? 'enemy' : 'player'].name));
  const held = { range: 'out of range', heat: 'held to stay cool', power: 'short of power' } as const;
  for (const reason of ['range', 'heat', 'power'] as const) {
    const names = log.held.filter((entry) => entry.reason === reason).map(({ weapon }) => weapon.name);
    if (names.length > 0) lines.push({ text: `${list(names)}: ${held[reason]}.` });
  }

  const { shutDown, exit } = after[side];
  if (shutDown && !before[side].shutDown) lines.push({ text: 'Overheats and shuts down.', important: true });
  if (!shutDown && before[side].shutDown) lines.push({ text: 'Cool enough to restart.', important: true });
  if (exit) lines.push({ text: EXITS[exit](setup[side].name), important: true });
  return lines;
}

/** Joins names, counting repeats, such as "2 × Cutter and Mortar". */
export function list(names: readonly string[]) {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  const words = [...counts].map(([name, count]) => (count > 1 ? `${count} × ${name}` : name));
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? '');
}

/** One line for each weapon that fired, then one for each thing it broke. */
function describeShots({ shots }: SideLog, target: string): Line[] {
  const volleys: SideLog['shots'][number][][] = [];
  for (const shot of shots) {
    const current = volleys.at(-1);
    // A new volley starts with a new weapon, or once this weapon has fired all its shots.
    if (current?.[0]?.weapon === shot.weapon && current.length < shot.weapon.shots) current.push(shot);
    else volleys.push([shot]);
  }
  return volleys.flatMap((volley) => {
    const [first] = volley;
    if (!first) return [];
    const { weapon, chance } = first;
    const hits = volley.filter(({ hit }) => hit);
    const struck = new Map<Location, number>();
    for (const { impacts } of hits) {
      for (const { location, armourLost, structureLost } of impacts) {
        struck.set(location, (struck.get(location) ?? 0) + armourLost + structureLost);
      }
    }
    const where = [...struck].map(([location, damage]) => `${damage} to the ${lower(location)}`);
    const score = weapon.shots > 1 ? `${hits.length} of ${volley.length} hit` : hits.length > 0 ? 'hits' : 'misses';
    const lines: Line[] = [{ text: `${weapon.name} ${score}${where.length > 0 ? `: ${where.join(', ')}` : ''}.`, chance }];
    for (const { location, destroyed, broken } of hits.flatMap(({ impacts }) => impacts)) {
      if (destroyed) lines.push({ text: `${target} loses its ${lower(location)}.`, important: true });
      if (broken.length > 0) lines.push({ text: `${target} loses a part: ${list(broken.map(partLabel))}.`, important: true });
    }
    return lines;
  });
}
