import { contracts } from '../../content';
import { LOCATIONS, type Contract } from '../../content/schema';
import { findChassis } from '../lab/builds';
import { list } from './describe';
import { partLabel } from './parts';

interface Props {
  contract: Contract;
  beaten: ReadonlySet<string>;
  onChoose: (contract: Contract) => void;
}

export function Contracts({ contract, beaten, onChoose }: Props) {
  const { enemy, distance, weightLimit, brief } = contract;
  const equipment = LOCATIONS.flatMap((location) => enemy.build.equipment[location]).map(partLabel);
  const armour = LOCATIONS.reduce((sum, location) => sum + enemy.build.armour[location], 0);
  return (
    <section className="contracts" aria-labelledby="contracts-name">
      <h2 id="contracts-name">Contracts</h2>
      <div className="choices" role="radiogroup" aria-label="Contract">
        {contracts.map((entry) => (
          <label key={entry.id}>
            <input type="radio" name="contract" checked={entry === contract} onChange={() => onChoose(entry)} />
            <span>
              {entry.name}
              {beaten.has(entry.id) ? ' ✓ beaten' : ''}
            </span>
          </label>
        ))}
      </div>
      <div className="brief">
        <p>{brief}</p>
        <dl>
          <div>
            <dt>Enemy</dt>
            <dd>
              {enemy.name}, a {findChassis(enemy.build.chassis).name} with {armour} armour
            </dd>
          </div>
          <div>
            <dt>Carrying</dt>
            <dd>{list(equipment)}</dd>
          </div>
          <div>
            <dt>Fights at</dt>
            <dd>{enemy.orders.range} m</dd>
          </div>
          <div>
            <dt>You start</dt>
            <dd>{distance} m apart</dd>
          </div>
          <div>
            <dt>Heaviest mech allowed</dt>
            <dd>{weightLimit / 1000} t</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
