import { LOCATIONS } from '../../content/schema';
import { prospect } from '../../engine/battle/attack';
import { distance, SIZES } from '../../engine/battle/sight';
import { mounted, type Battle, type Mech, type Slot } from '../../engine/battle/state';
import { LOCATION_NAMES } from '../../engine/build';
import { AIM_PENALTY, AIM_SHARE, type Aim } from '../../engine/hit';
import { catalogue } from '../lab/builds';
import { MechDiagram } from '../MechDiagram';
import { Working } from '../Working';
import { HeatBar } from './HeatBar';
import { chassisOf, partStates } from './parts';

const AIM_NAMES: Record<Aim, string> = { any: 'Anywhere', torso: 'Torso', arms: 'Arms', legs: 'Legs' };

interface Props {
  battle: Battle;
  mech: Mech;
  foe: Mech;
  aim: Aim;
  ready: boolean;
  onAim: (aim: Aim) => void;
  onFire: (slot: Slot) => void;
  onClose: () => void;
}

/** Everything a player should know before pulling the trigger. */
export function TargetPanel({ battle, mech, foe, aim, ready, onAim, onFire, onClose }: Props) {
  const guns = mounted(mech, catalogue).map((gun) => ({ ...gun, odds: prospect(battle, mech, foe, gun.weapon, aim) }));
  const shot = guns.find(({ odds }) => typeof odds !== 'string')?.odds;
  const lands = shot && typeof shot !== 'string' ? shot.lands : null;
  const range = distance(mech, foe);
  return (
    <section className="sheet target" aria-label={`Target: ${foe.name}`}>
      <div className="sheet-top">
        <MechDiagram chassis={chassisOf(foe)} parts={partStates(foe)} title={`${foe.name}, armour and structure left`} />
        <div>
          <div className="title-row">
            <h2>{foe.name}</h2>
            <button type="button" className="plain" onClick={onClose}>Back</button>
          </div>
          <p className="quiet">
            Size {SIZES[foe.sizeClass].letter}, {range} {range === 1 ? 'tile' : 'tiles'} from {mech.name}
          </p>
          <HeatBar mech={foe} />
          <p className="quiet">Carries {mounted(foe, catalogue).map(({ weapon }) => weapon.name.toLowerCase()).join(', ') || 'nothing that works'}.</p>
        </div>
      </div>
      <fieldset>
        <legend>Aim for</legend>
        <div className="choices">
          {(Object.keys(AIM_NAMES) as Aim[]).map((option) => (
            <label key={option}>
              <input type="radio" name="aim" checked={aim === option} onChange={() => onAim(option)} />
              <span>{AIM_NAMES[option]}</span>
            </label>
          ))}
        </div>
        <small className="quiet">
          {aim === 'any' ? 'The best chance to hit.' : `${AIM_PENALTY}% harder, but ${AIM_SHARE}% of hits land where you aim.`}
          {lands ? ` A hit lands on: ${LOCATIONS.filter((location) => lands[location] > 0).map((location) => `${LOCATION_NAMES[location].toLowerCase()} ${lands[location]}%`).join(', ')}.` : ''}
        </small>
      </fieldset>
      <ul className="fire-list">
        {guns.map(({ key, slot, weapon, odds }) => {
          const fired = mech.fired.includes(key);
          const short = mech.actions < weapon.actions;
          const tooHot = mech.heat + weapon.heat - mech.stats.cooling > mech.stats.heatLimit;
          return (
            <li key={key}>
              {typeof odds === 'string' ? (
                <p className="gun-name">
                  <strong>{weapon.name}</strong> <span className="quiet">{odds === 'too far' ? `Reaches ${weapon.range} tiles` : 'No clear line'}</span>
                </p>
              ) : (
                <Working stat={odds.chance}>
                  <span className="gun-name">
                    <strong>{weapon.name}</strong>
                    <span className="quiet">
                      {odds.shots > 1 ? `${odds.shots} shots of ${odds.damage}` : `${odds.damage} damage`}, about {Math.round(odds.average / 100)}. Heat +{weapon.heat}
                      {tooHot && !fired ? '. Will overheat' : ''}
                    </span>
                  </span>
                  <span className="odds-value">{odds.chance.value}%</span>
                </Working>
              )}
              <button
                type="button"
                className="main"
                aria-label={`Fire ${weapon.name}, ${weapon.actions} action points`}
                disabled={!ready || fired || short || mech.shutDown || typeof odds === 'string'}
                onClick={() => onFire(slot)}
              >
                {fired ? 'Fired' : <>Fire <small>{weapon.actions} AP</small></>}
              </button>
            </li>
          );
        })}
      </ul>
      {guns.length === 0 ? <p className="not-ready">Every weapon is gone.</p> : null}
    </section>
  );
}
