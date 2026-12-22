import chassisData from './chassis.json';
import { checkChassis, checkWeapons, type Chassis, type Weapon } from './schema';
import weaponData from './weapons.json';

// Treated as unknown until checked, so that mistakes get a clear message instead of a type error.
const weaponList: unknown = weaponData;
const chassisList: unknown = chassisData;

const problems = [...checkWeapons(weaponList), ...checkChassis(chassisList)];
if (problems.length > 0) throw new Error(`The game's content has problems:\n${problems.join('\n')}`);

export const weapons = weaponList as readonly Weapon[];
export const chassis = chassisList as readonly Chassis[];
