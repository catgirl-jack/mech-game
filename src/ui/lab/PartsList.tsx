import { number } from '../format';
import { catalogue } from './builds';

export function PartsList() {
  return (
    <details className="parts-list">
      <summary>Parts list, with every stat</summary>
      <div className="scroller" tabIndex={0} role="region" aria-label="Weapons">
        <table>
          <caption>Weapons</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Damage</th>
              <th scope="col">Shots</th>
              <th scope="col">Accuracy</th>
              <th scope="col">Reach</th>
              <th scope="col">Action points</th>
              <th scope="col">Heat</th>
              <th scope="col">Power</th>
              <th scope="col">Slots</th>
              <th scope="col">Weight</th>
            </tr>
          </thead>
          <tbody>
            {catalogue.weapons.map((weapon) => (
              <tr key={weapon.id}>
                <th scope="row">{weapon.name}</th>
                <td>{weapon.damage}</td>
                <td>{weapon.shots}</td>
                <td>{weapon.accuracy}%</td>
                <td>
                  {weapon.minRange > 0 ? `${weapon.minRange} to ` : 'up to '}
                  {weapon.range} tiles
                </td>
                <td>{weapon.actions}</td>
                <td>{weapon.heat}</td>
                <td>{weapon.power}</td>
                <td>{weapon.space}</td>
                <td>{number(weapon.weight)} kg</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="scroller" tabIndex={0} role="region" aria-label="Systems">
        <table>
          <caption>Systems</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Cooling</th>
              <th scope="col">Power added</th>
              <th scope="col">Slots</th>
              <th scope="col">Weight</th>
            </tr>
          </thead>
          <tbody>
            {catalogue.systems.map((system) => (
              <tr key={system.id}>
                <th scope="row">{system.name}</th>
                <td>{system.cooling}</td>
                <td>{system.power}</td>
                <td>{system.space}</td>
                <td>{number(system.weight)} kg</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
