/** From this share of its heat limit, a mech is running hot and aims less well. */
export const HOT_SHARE = 50;
/** A mech that shut down starts again once its heat is at or below this share of its limit. */
export const RESTART_SHARE = 40;

/** A whole share of a heat limit, rounded down. */
export const shareOf = (limit: number, percent: number) => Math.floor((limit * percent) / 100);

export const isHot = (heat: number, limit: number) => heat >= shareOf(limit, HOT_SHARE);
