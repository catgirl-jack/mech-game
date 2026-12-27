import { LOCATIONS, type Chassis, type Location } from '../../content/schema';
import type { Mech } from '../../engine/battle/state';
import type { PartState } from '../MechDiagram';
import { findChassis } from '../lab/builds';

export const chassisOf = (mech: Mech): Chassis => findChassis(mech.build.chassis);

/** What to draw on each part of a damaged mech. */
export function partStates(mech: Mech): Record<Location, PartState> {
  const { structure } = chassisOf(mech);
  return Object.fromEntries(
    LOCATIONS.map((location): [Location, PartState] => {
      const [armour, inside] = [mech.condition.armour[location], mech.condition.structure[location]];
      const most = mech.build.armour[location] + structure[location];
      return [
        location,
        {
          level: (armour + inside) / Math.max(1, most),
          state: inside === 0 ? 'gone' : armour > 0 ? 'armoured' : 'bare',
          value: String(armour + inside),
        },
      ];
    }),
  ) as Record<Location, PartState>;
}
