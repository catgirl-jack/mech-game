import chassisData from './chassis.json';
import { checkChassis, checkSharedIds, checkSystems, checkWeapons, type Chassis, type System, type Weapon } from './schema';
import systemData from './systems.json';
import weaponData from './weapons.json';

// Treated as unknown until checked, so that mistakes get a clear message instead of a type error.
const weaponList: unknown = weaponData;
const systemList: unknown = systemData;
const chassisList: unknown = chassisData;

const problems = [
  ...checkWeapons(weaponList),
  ...checkSystems(systemList),
  ...checkSharedIds(weaponList, systemList),
  ...checkChassis(chassisList),
];
if (problems.length > 0) throw new Error(`The game's content has problems:\n${problems.join('\n')}`);

export const weapons = weaponList as readonly Weapon[];
export const systems = systemList as readonly System[];
export const chassis = chassisList as readonly Chassis[];
