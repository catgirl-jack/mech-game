import type { Contract } from '../content/schema';
import type { Build, Catalogue } from './build';

/** Says why a mech cannot be sent on a contract. An empty result means it can. */
export function checkEntry(build: Build, { weightLimit }: Contract, catalogue: Catalogue): string[] {
  const chassis = catalogue.chassis.find(({ id }) => id === build.chassis);
  // The chassis decides, not the finished weight, so that a half-empty heavy mech cannot slip into a light contract.
  if (!chassis || chassis.maxWeight <= weightLimit) return [];
  return [`${chassis.name} is too heavy for this contract: a ${chassis.maxWeight / 1000} t mech, ${weightLimit / 1000} t allowed.`];
}
