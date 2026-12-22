import { total, type Stat, type StatPart } from './stat';

/** From this share of its heat limit, a mech is running hot and aims less well. */
export const HOT_SHARE = 50;
/** A mech that shut down starts again once its heat is at or below this share of its limit. */
export const RESTART_SHARE = 40;

/** A whole share of a heat limit, rounded down. */
export const shareOf = (limit: number, percent: number) => Math.floor((limit * percent) / 100);

export const isHot = (heat: number, limit: number) => heat >= shareOf(limit, HOT_SHARE);

export interface HeatChange {
  /** The heat at the end of the round, with everything that changed it. */
  heat: Stat;
  /** Whether the mech is shut down for the next round. */
  shutDown: boolean;
}

/**
 * Works out heat at the end of a round. Going over the limit shuts the mech down: it cannot move or fire, and
 * is easier to hit, until it has cooled enough to restart.
 */
export function endRound(options: {
  heat: number;
  limit: number;
  cooling: number;
  fired: readonly StatPart[];
  shutDown: boolean;
}): HeatChange {
  const { heat, limit, cooling, fired, shutDown } = options;
  const made = fired.filter((part) => part.value > 0);
  const before = total('', '', [{ label: '', value: heat }, ...made]).value;
  // Heat cannot fall below zero, so spare cooling is not counted.
  const cooled = Math.min(cooling, before);

  const stat = total('Heat', `of ${limit}`, [
    { label: 'Already hot', value: heat },
    ...made,
    { label: 'Cooling', value: -cooled, ...(cooled < cooling ? { working: `${cooling} available` } : {}) },
  ]);
  return { heat: stat, shutDown: shutDown ? stat.value > shareOf(limit, RESTART_SHARE) : stat.value > limit };
}
