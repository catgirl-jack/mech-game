import { AIMS, type Aim } from './hit';

/** What a pilot follows during a fight. */
export interface Orders {
  /** The distance to fight at, in metres. */
  range: number;
  aim: Aim;
  /**
   * How hot to run, as a percentage of the heat limit. The pilot holds fire to stay at or below it. Over 100
   * accepts shutting down.
   */
  heat: number;
  /** Withdraw once the torso is down to this percentage. 0 means never. */
  retreat: number;
}

export const ORDER_LIMITS = {
  range: { min: 50, max: 900 },
  heat: { min: 10, max: 200 },
  retreat: { min: 0, max: 90 },
} as const;

export const DEFAULT_ORDERS: Orders = { range: 300, aim: 'any', heat: 100, retreat: 0 };

/** Returns what is wrong with a set of orders. An empty result means they can be followed. */
export function checkOrders(orders: Orders): string[] {
  const problems: string[] = [];
  for (const field of ['range', 'heat', 'retreat'] as const) {
    const { min, max } = ORDER_LIMITS[field];
    const value = orders[field];
    if (!Number.isInteger(value) || value < min || value > max) {
      problems.push(`The ${field} order must be a whole number from ${min} to ${max}, but is ${value}.`);
    }
  }
  if (!Object.hasOwn(AIMS, orders.aim)) {
    problems.push(`The aim order must be one of ${Object.keys(AIMS).join(', ')}, but is ${orders.aim}.`);
  }
  return problems;
}
