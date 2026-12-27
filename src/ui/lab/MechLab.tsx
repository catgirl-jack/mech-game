import { LOCATIONS, type Location } from '../../content/schema';
import { checkBuild, type Build } from '../../engine/build';
import { MechDiagram, type PartState } from '../MechDiagram';
import { catalogue, findChassis, startingBuild } from './builds';
import { LocationCard } from './LocationCard';
import { PartsList } from './PartsList';
import { Totals } from './Totals';

interface Props {
  build: Build;
  onBuild: (build: Build) => void;
  onDone: () => void;
}

export function MechLab({ build, onBuild, onDone }: Props) {
  const chassis = findChassis(build.chassis);
  const { problems, report } = checkBuild(build, catalogue);
  const parts = Object.fromEntries(
    LOCATIONS.map((location): [Location, PartState] => [
      location,
      {
        level: build.armour[location] / chassis.maxArmour[location],
        state: 'armoured',
        value: String(build.armour[location]),
      },
    ]),
  ) as Record<Location, PartState>;

  return (
    <div className="lab">
      <section className="bench" aria-labelledby="bench-name">
        <h2 id="bench-name">Refit {chassis.name}</h2>
        <div className="layout">
          <figure>
            <MechDiagram chassis={chassis} parts={parts} title={`${chassis.name}, armour fitted`} />
            <figcaption className="quiet">Armour points on each part</figcaption>
          </figure>
          {LOCATIONS.map((location) => (
            <LocationCard key={location} {...{ location, chassis, build, report }} onChange={onBuild} />
          ))}
        </div>
        <PartsList />
      </section>

      <div className="side">
        <div className="verdict">
          <div role="status">
            {problems.length === 0 ? (
              <p className="ready">Ready to fight.</p>
            ) : (
              <>
                <p className="not-ready">Not ready to fight.</p>
                <ul>
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <button type="button" className="main" disabled={problems.length > 0} onClick={onDone}>
            Done
          </button>
          <button type="button" className="plain" onClick={() => onBuild(startingBuild(build.chassis))}>
            Put back the standard fit
          </button>
        </div>
        {report ? <Totals report={report} /> : null}
      </div>
    </div>
  );
}
