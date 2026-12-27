import type { Event } from './battle';
import { strength } from './battle';
import { ACTIONS, isOut, type Battle, type Mech, type Side } from './state';

/** One order and what came of it. A list of these, plus the first battle, is a full record. */
export interface Entry {
  battle: Battle;
  events: readonly Event[];
}

export interface MechRecord {
  id: string;
  name: string;
  side: Side;
  out: boolean;
  /** Armour and structure left, as a percentage of what it started with. */
  left: number;
  shots: number;
  hits: number;
  dealt: number;
  taken: number;
  knockouts: number;
  /** Where its action points went. */
  actions: { moving: number; firing: number; cooling: number; unused: number };
}

export interface Summary {
  winner: Side | 'draw';
  rounds: number;
  mechs: readonly MechRecord[];
  /** The round that swung the battle most, and which way. */
  turning: { round: number; side: Side; lost: number; knockouts: readonly string[] } | null;
  /** Damage your shots did, and what the same shots would do on average. */
  luck: { dealt: number; expected: number };
  /** How the damage you took reached you, as percentages. */
  hurt: { open: number; flank: number };
  /** One thing to try next time. Only after a loss. */
  advice: string | null;
}

const share = (part: number, whole: number) => (whole > 0 ? Math.round((part * 100) / whole) : 0);
const damageOf = (event: Extract<Event, { type: 'fire' }>) =>
  event.shots.flat().reduce((sum, { armourLost, structureLost }) => sum + armourLost + structureLost, 0);
const sideStrength = (battle: Battle, side: Side) =>
  battle.mechs.filter((mech) => mech.side === side).reduce((sum, mech) => sum + strength(mech), 0);

/** Goes back over a finished battle and says what decided it. */
export function summarise(start: Battle, entries: readonly Entry[]): Summary {
  const end = entries.at(-1)?.battle ?? start;
  const records = new Map(
    start.mechs.map((mech) => {
      const last = end.mechs.find(({ id }) => id === mech.id) as Mech;
      const record: MechRecord = {
        id: mech.id,
        name: mech.name,
        side: mech.side,
        out: isOut(last),
        left: share(strength(last), strength(mech)),
        shots: 0,
        hits: 0,
        dealt: 0,
        taken: 0,
        knockouts: 0,
        actions: { moving: 0, firing: 0, cooling: 0, unused: 0 },
      };
      return [mech.id, record];
    }),
  );
  const luck = { dealt: 0, expected: 0 };
  let [taken, open, flank] = [0, 0, 0];
  let before = start;
  for (const { battle, events } of entries) {
    for (const event of events) {
      const record = 'mech' in event ? records.get(event.mech) : undefined;
      if (!record) continue;
      const spent = (before.mechs.find(({ id }) => id === record.id)?.actions ?? 0) - (battle.mechs.find(({ id }) => id === record.id)?.actions ?? 0);
      if (event.type === 'move') record.actions.moving += spent;
      if (event.type === 'vent') record.actions.cooling += spent;
      if (event.type !== 'fire') continue;
      const damage = damageOf(event);
      const target = records.get(event.target);
      record.actions.firing += spent;
      record.shots += event.shots.length;
      record.hits += event.shots.filter((impacts) => impacts.length > 0).length;
      record.dealt += damage;
      if (event.knockedOut) record.knockouts += 1;
      if (target) target.taken += damage;
      if (record.side === 'player') {
        luck.dealt += damage;
        luck.expected += event.prospect.average;
      } else {
        taken += damage;
        if (event.prospect.cover.hidden < 10) open += damage;
        if (event.prospect.arc !== 'front') flank += damage;
      }
    }
    // Whatever a side still had when its turn ended went unused. A mech that was shut down had no choice.
    if (events.some(({ type }) => type === 'turn') && before.turn === 'player') {
      for (const mech of before.mechs) {
        const record = records.get(mech.id);
        if (record && mech.side === 'player' && !isOut(mech) && !mech.shutDown) record.actions.unused += mech.actions;
      }
    }
    before = battle;
  }
  luck.expected = Math.round(luck.expected / 100);

  // Compare what each side lost in each round.
  let turning: Summary['turning'] = null;
  let from = start;
  let index = 0;
  while (index < entries.length) {
    const { round } = from;
    let to = from;
    const fallen: string[] = [];
    while (index < entries.length) {
      const entry = entries[index] as Entry;
      index += 1;
      to = entry.battle;
      for (const event of entry.events) {
        if (event.type === 'fire' && event.knockedOut) fallen.push(records.get(event.target)?.name ?? '');
      }
      if (to.round !== round) break;
    }
    const [player, enemy] = (['player', 'enemy'] as const).map((side) => sideStrength(from, side) - sideStrength(to, side)) as [number, number];
    const swing = Math.abs(player - enemy);
    if (swing > (turning?.lost ?? 0)) turning = { round, side: enemy > player ? 'player' : 'enemy', lost: swing, knockouts: fallen };
    from = to;
  }

  const winner = end.winner ?? 'draw';
  const mechs = [...records.values()];
  const mine = mechs.filter(({ side }) => side === 'player');
  const all = mine.reduce((sum, { actions }) => sum + actions.moving + actions.firing + actions.cooling + actions.unused, 0);
  const unused = mine.reduce((sum, { actions }) => sum + actions.unused, 0);
  const hurt = { open: share(open, taken), flank: share(flank, taken) };
  const advise = () => {
    if (all >= ACTIONS && share(unused, all) >= 25) return `${share(unused, all)}% of your action points went unused. Venting heat or stepping into cover is worth the last one.`;
    if (hurt.open >= 60) return `${hurt.open}% of the damage you took landed while your mechs stood in the open. End turns behind something solid.`;
    if (hurt.flank >= 35) return `${hurt.flank}% of the damage you took came from the side or behind. Keep the enemy on one side of you.`;
    if (luck.dealt * 100 < luck.expected * 75) return 'The dice were against you. The same plan would usually do better.';
    return 'Try putting both mechs on one target. A mech that is out cannot shoot back.';
  };
  return { winner, rounds: Math.min(end.round, 30), mechs, turning, luck, hurt, advice: winner === 'player' ? null : advise() };
}
