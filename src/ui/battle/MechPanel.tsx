import { prospect } from '../../engine/battle/attack';
import { distance, SIZES } from '../../engine/battle/sight';
import { mounted, sideOf, type Battle, type Mech } from '../../engine/battle/state';
import { catalogue } from '../lab/builds';
import { MechDiagram } from '../MechDiagram';
import { HeatBar } from './HeatBar';
import { chassisOf, partStates } from './parts';

interface Props {
  battle: Battle;
  mech: Mech;
  ready: boolean;
  onTarget: (id: string) => void;
}

/** The chosen mech: its state, its weapons, and who it could shoot. */
export function MechPanel({ battle, mech, ready, onTarget }: Props) {
  const guns = mounted(mech, catalogue);
  const foes = sideOf(battle, 'enemy').map((foe) => {
    const odds = guns.map(({ weapon }) => prospect(battle, mech, foe, weapon, 'any'));
    const best = Math.max(0, ...odds.map((entry) => (typeof entry === 'string' ? 0 : entry.chance.value)));
    const why = odds.includes('no clear line') ? 'no clear line' : 'out of range';
    return { foe, best, why, range: distance(mech, foe) };
  });
  return (
    <section className="sheet" aria-label={mech.name}>
      <div className="sheet-top">
        <MechDiagram chassis={chassisOf(mech)} parts={partStates(mech)} title={`${mech.name}, armour and structure left`} />
        <div>
          <h2>{mech.name}</h2>
          <p className="quiet">
            {chassisOf(mech).name}, size {SIZES[mech.sizeClass].letter}
          </p>
          <HeatBar mech={mech} />
          <ul className="guns">
            {guns.map(({ key, weapon }) => (
              <li key={key} className={mech.fired.includes(key) ? 'used' : ''}>
                <span>{weapon.name}</span>
                <span className="quiet">{mech.fired.includes(key) ? 'fired' : `${weapon.actions} AP, reach ${weapon.range}`}</span>
              </li>
            ))}
          </ul>
          {guns.length === 0 ? <p className="not-ready">Every weapon is gone.</p> : null}
        </div>
      </div>
      <h3>Enemies</h3>
      <ul className="foes">
        {foes.map(({ foe, best, why, range }) => (
          <li key={foe.id}>
            <button type="button" disabled={!ready} onClick={() => onTarget(foe.id)}>
              <span>
                <strong>{foe.name}</strong> {SIZES[foe.sizeClass].letter}, {range} {range === 1 ? 'tile' : 'tiles'} away
              </span>
              <span>{best > 0 ? `up to ${best}%` : why}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
