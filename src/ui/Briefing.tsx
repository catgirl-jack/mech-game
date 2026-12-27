import type { Mission } from '../content/schema';
import { LOCATIONS } from '../content/schema';
import { fields } from '../content';
import { SIZES } from '../engine/battle/sight';
import { checkBuild, type Build } from '../engine/build';
import { number } from './format';
import { catalogue, findChassis, startingBuild } from './lab/builds';
import { Portrait } from './Portrait';

interface Props {
  mission: Mission;
  squad: readonly Build[];
  onChange: (slot: number, build: Build) => void;
  onRefit: (slot: number) => void;
  onStart: () => void;
}

const SIZE_NOTES = {
  light: 'Quick and hard to hit. Ducks behind cars and walls.',
  medium: 'Steady all-rounder.',
  heavy: 'Slow and tough, with the most guns. Too wide for alleys.',
} as const;

const partNames = new Map([...catalogue.weapons, ...catalogue.systems].map(({ id, name }) => [id, name]));

/** What a mech carries, such as "2 × Cutter, Scattergun". */
function carries({ equipment }: Pick<Build, 'equipment'>) {
  const counts = new Map<string, number>();
  for (const id of LOCATIONS.flatMap((location) => equipment[location])) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, count]) => `${count > 1 ? `${count} × ` : ''}${partNames.get(id) ?? id}`).join(', ');
}

export function Briefing({ mission, squad, onChange, onRefit, onStart }: Props) {
  const field = fields.find(({ id }) => id === mission.field);
  const weight = squad.reduce((sum, { chassis }) => sum + findChassis(chassis).maxWeight, 0);
  const problems = [
    ...(weight > mission.weightLimit
      ? [`The boats can carry ${number(mission.weightLimit / 1000)} tonnes. This squad's frames add up to ${number(weight / 1000)}.`]
      : []),
    ...squad.flatMap((build) => checkBuild(build, catalogue).problems.map((problem) => `${findChassis(build.chassis).name}: ${problem}`)),
  ];
  return (
    <div className="briefing">
      <section className="mission" aria-labelledby="mission-name">
        <img src={`${import.meta.env.BASE_URL}art/fields/${mission.field}/preview.webp`} width="1200" height="675" alt="A flooded, overgrown street at night, with neon signs reflected in the water" />
        <div className="mission-words">
          <h2 id="mission-name">{mission.name}</h2>
          <p>{mission.brief}</p>
          <p className="quiet">{field?.brief}</p>
        </div>
      </section>

      <section aria-labelledby="squad-name">
        <h2 id="squad-name">Your squad</h2>
        <p className="quiet">Send two mechs. Together their frames can weigh up to {number(mission.weightLimit / 1000)} tonnes.</p>
        <div className="slots">
          {squad.map((build, slot) => {
            const chassis = findChassis(build.chassis);
            const { report } = checkBuild(build, catalogue);
            const armour = LOCATIONS.reduce((sum, location) => sum + build.armour[location], 0);
            return (
              <article key={slot} className="slot" aria-label={`Mech ${slot + 1}`}>
                <div className="slot-art"><Portrait sizeClass={chassis.weightClass} /></div>
                <div>
                  <div className="choices" role="radiogroup" aria-label={`Chassis for mech ${slot + 1}`}>
                    {catalogue.chassis.map(({ id, name, weightClass }) => (
                      <label key={id}>
                        <input type="radio" name={`slot-${slot}`} checked={id === build.chassis} onChange={() => onChange(slot, startingBuild(id))} />
                        <span><strong>{name}</strong> {SIZES[weightClass].letter}</span>
                      </label>
                    ))}
                  </div>
                  <p>{SIZE_NOTES[chassis.weightClass]}</p>
                  <dl>
                    <div><dt>Carries</dt><dd>{carries(build)}</dd></div>
                    <div><dt>Armour</dt><dd>{armour} points</dd></div>
                    <div><dt>Stride</dt><dd>{report?.speed.value ?? 0} tiles for each action point</dd></div>
                  </dl>
                  <button type="button" onClick={() => onRefit(slot)}>Refit {chassis.name}</button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="verdict start">
        <div role="status">
          {problems.length === 0 ? <p className="ready">Ready to go.</p> : <ul className="not-ready">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
        </div>
        <button type="button" className="main" disabled={problems.length > 0} onClick={onStart}>Start the battle</button>
      </div>

      <section aria-labelledby="enemy-name">
        <h2 id="enemy-name">Who is waiting</h2>
        <ul className="waiting">
          {mission.enemy.map(({ name, build }) => {
            const chassis = findChassis(build.chassis);
            return (
              <li key={name}>
                <Portrait sizeClass={chassis.weightClass} side="enemy" />
                <p>
                  <strong>{name}</strong>, {chassis.name} {SIZES[chassis.weightClass].letter}
                  <br />
                  <span className="quiet">{carries(build)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rules" aria-labelledby="rules-name">
        <h2 id="rules-name">How a battle works</h2>
        <ul>
          <li><strong>Six action points a turn</strong> for each mech, shared between moving, firing and venting heat.</li>
          <li><strong>Cover is real.</strong> Whatever hides part of a mech comes straight off the chance to hit it.</li>
          <li><strong>Go around.</strong> Shots from the side hit more often, and from behind more often still.</li>
          <li><strong>Watch your heat.</strong> A mech that ends its turn over its limit shuts down until it cools. Water helps.</li>
          <li><strong>Parts matter.</strong> Take the arms to take the guns, the legs to slow it, or the torso or head to finish it.</li>
        </ul>
      </section>
    </div>
  );
}
