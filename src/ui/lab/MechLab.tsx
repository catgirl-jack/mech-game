import { LOCATIONS, type Location } from '../../content/schema';
import { checkBuild, type Build } from '../../engine/build';
import type { Orders } from '../../engine/orders';
import { number } from '../format';
import { MechDiagram, type PartState } from '../MechDiagram';
import { catalogue, findChassis } from './builds';
import { LocationCard } from './LocationCard';
import { OrdersPanel } from './OrdersPanel';
import { PartsList } from './PartsList';
import { Totals } from './Totals';

interface Props {
  build: Build;
  orders: Orders;
  onChassis: (id: string) => void;
  onBuild: (build: Build) => void;
  onOrders: (orders: Orders) => void;
  /** Reasons outside the build itself, such as a contract's weight limit. */
  refusals: readonly string[];
  onFight: () => void;
}

export function MechLab({ build, orders, onChassis, onBuild, onOrders, refusals, onFight }: Props) {
  const chassis = findChassis(build.chassis);
  const { problems: faults, report } = checkBuild(build, catalogue);
  const problems = [...refusals, ...faults];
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
        <h2 id="bench-name">Your mech</h2>
        <div className="choices chassis" role="radiogroup" aria-label="Chassis">
          {catalogue.chassis.map(({ id, name, weightClass, maxWeight }) => (
            <label key={id}>
              <input type="radio" name="chassis" checked={id === build.chassis} onChange={() => onChassis(id)} />
              <span>
                <strong>{name}</strong> {weightClass}, {number(maxWeight / 1000)} t
              </span>
            </label>
          ))}
        </div>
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
          <button type="button" className="main" disabled={problems.length > 0} onClick={onFight}>
            Fight
          </button>
        </div>
        {report ? <Totals report={report} /> : null}
        <OrdersPanel orders={orders} heatLimit={chassis.heatLimit} onChange={onOrders} />
      </div>
    </div>
  );
}
