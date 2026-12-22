import type { Chassis, Location } from '../../content/schema';
import { LOCATION_NAMES, type Build, type BuildReport } from '../../engine/build';
import { number, quantity } from '../format';
import { Slider } from '../Slider';
import { catalogue } from './builds';

interface Props {
  location: Location;
  chassis: Chassis;
  build: Build;
  report: BuildReport | null;
  onChange: (build: Build) => void;
}

const allParts = [...catalogue.weapons, ...catalogue.systems];
const partNamed = (id: string) => allParts.find((part) => part.id === id);

export function LocationCard({ location, chassis, build, report, onChange }: Props) {
  const name = LOCATION_NAMES[location];
  const equipment = build.equipment[location];
  const used = report?.space[location].used.value ?? 0;
  const free = chassis.space[location] - used;
  const max = chassis.maxArmour[location];

  const setEquipment = (items: readonly string[]) =>
    onChange({ ...build, equipment: { ...build.equipment, [location]: items } });
  const setArmour = (points: number) => onChange({ ...build, armour: { ...build.armour, [location]: points } });
  const options = (parts: typeof allParts) =>
    parts.map((part) => (
      <option key={part.id} value={part.id} disabled={part.space > free}>
        {part.name}, {quantity(part.space, 'slots')}, {number(part.weight)} kg
        {part.space > free ? ' (no room)' : ''}
      </option>
    ));

  return (
    <section className={`location at-${location}`} aria-labelledby={`${location}-name`}>
      <header>
        <h3 id={`${location}-name`}>{name}</h3>
        <p className={free < 0 ? 'over' : 'quiet'}>
          {used} of {quantity(chassis.space[location], 'slots')}
        </p>
      </header>

      {equipment.length > 0 ? (
        <ul className="fitted">
          {equipment.map((id, index) => {
            const part = partNamed(id);
            return (
              <li key={`${id} ${index}`}>
                <span>{part?.name ?? id}</span>
                <button
                  type="button"
                  className="plain"
                  aria-label={`Remove ${part?.name ?? id} from ${name.toLowerCase()}`}
                  onClick={() => setEquipment(equipment.filter((_, position) => position !== index))}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <select
        aria-label={`Fit a part to ${name.toLowerCase()}`}
        value=""
        onChange={(event) => setEquipment([...equipment, event.target.value])}
      >
        <option value="" disabled>
          {free > 0 ? 'Fit a part' : 'Full'}
        </option>
        <optgroup label="Weapons">{options(catalogue.weapons.slice())}</optgroup>
        <optgroup label="Systems">{options(catalogue.systems.slice())}</optgroup>
      </select>

      <Slider
        label="Armour"
        name={`${name} armour`}
        reading={`${build.armour[location]} of ${max}`}
        value={build.armour[location]}
        min={0}
        max={max}
        onChange={setArmour}
      />
    </section>
  );
}
