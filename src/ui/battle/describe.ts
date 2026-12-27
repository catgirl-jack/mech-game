import type { Event } from '../../engine/battle/battle';
import type { Battle } from '../../engine/battle/state';
import { LOCATION_NAMES } from '../../engine/build';
import { catalogue } from '../lab/builds';

/** One plain line for each thing that happened. */
export function describeEvent(event: Event, battle: Battle): string | null {
  const name = (id: string) => battle.mechs.find((mech) => mech.id === id)?.name ?? id;
  switch (event.type) {
    case 'move':
      return `${name(event.mech)} moved ${event.path.length} ${event.path.length === 1 ? 'tile' : 'tiles'}.`;
    case 'fire': {
      const weapon = catalogue.weapons.find(({ id }) => id === event.weapon)?.name ?? event.weapon;
      const hits = event.shots.filter((impacts) => impacts.length > 0).length;
      const impacts = event.shots.flat();
      const damage = impacts.reduce((sum, { armourLost, structureLost }) => sum + armourLost + structureLost, 0);
      const gone = impacts.filter(({ destroyed }) => destroyed).map(({ location }) => LOCATION_NAMES[location].toLowerCase());
      const result =
        hits === 0
          ? 'and missed'
          : `for ${damage} damage${event.shots.length > 1 ? `, with ${hits} of ${event.shots.length} shots` : ''}`;
      return `${name(event.mech)} fired a ${weapon.toLowerCase()} at ${name(event.target)} (${event.prospect.chance.value}%) ${result}.${gone.length > 0 ? ` Lost: ${gone.join(', ')}.` : ''}${event.knockedOut ? ` ${name(event.target)} is out.` : ''}`;
    }
    case 'vent':
      return `${name(event.mech)} vented ${event.cooled} heat.`;
    case 'shutdown':
      return `${name(event.mech)} overheated and shut down.`;
    case 'restart':
      return `${name(event.mech)} started up again.`;
    case 'turn':
      return event.side === 'player' ? `Round ${event.round}.` : null;
    default:
      return null;
  }
}
