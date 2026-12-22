import { useMemo } from 'react';
import { LOCATION_NAMES } from '../../engine/build';
import { SIDES, type Exit, type Fight } from '../../engine/fight';
import { countWins, reportBattle, type SideReport } from '../../engine/report';
import { number } from '../format';
import { catalogue } from '../lab/builds';
import { explainCause, LOSS_HINTS, LOSS_NAMES, percent, shownLosses } from './causes';
import { list } from './describe';
import { partLabel } from './parts';

const FIGHTS = 100;

const ENDINGS: Record<Exit, string> = {
  torso: 'its torso was destroyed',
  head: 'its head was destroyed',
  escaped: 'it withdrew',
  surrendered: 'it could neither walk nor fire',
};

function ending({ setup, winner, ending: exit, rounds }: Fight) {
  if (!exit) return `Neither mech could finish the other in ${rounds} rounds.`;
  if (!winner) return `Both mechs went down in round ${rounds}.`;
  return `${setup[winner === 'player' ? 'enemy' : 'player'].name} was out in round ${rounds}, when ${ENDINGS[exit]}.`;
}

function Weapons({ name, report }: { name: string; report: SideReport }) {
  return (
    <div className="scroller" tabIndex={0} role="region" aria-label={`Weapons of ${name}`}>
      <table>
        <caption>{name}</caption>
        <thead>
          <tr>
            <th scope="col">Weapon</th>
            <th scope="col">Shots</th>
            <th scope="col">Hits</th>
            <th scope="col">Damage</th>
          </tr>
        </thead>
        <tbody>
          {report.weapons.map(({ weapon, count, shots, hits, damage }) => (
            <tr key={weapon.id}>
              <th scope="row">
                {count > 1 ? `${count} × ` : ''}
                {weapon.name}
              </th>
              <td>{number(shots)}</td>
              <td>{shots > 0 ? `${number(hits)} (${percent(hits / shots)})` : '0'}</td>
              <td>{number(damage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Props {
  fight: Fight;
  onWorkshop: () => void;
  onAgain: () => void;
  onReplay: () => void;
}

export function Report({ fight, onWorkshop, onAgain, onReplay }: Props) {
  const { setup, winner } = fight;
  const report = useMemo(() => reportBattle(fight, catalogue), [fight]);
  const wins = useMemo(() => countWins(fight.setup, catalogue, FIGHTS), [fight]);
  const cause = explainCause(fight, report);
  const { sides } = report;
  const names = { player: setup.player.name, enemy: setup.enemy.name };

  return (
    <article className={`report ${winner ?? 'draw'}`}>
      <header>
        <h2>{winner === 'player' ? 'You won' : winner === 'enemy' ? 'You lost' : 'A draw'}</h2>
        <p>{ending(fight)}</p>
      </header>

      {cause ? (
        <section className="cause" aria-labelledby="cause-name">
          <h3 id="cause-name">{cause.title}</h3>
          <p>{cause.detail}</p>
          {cause.advice ? <p className="advice">{cause.advice}</p> : null}
        </section>
      ) : null}

      <section className="odds" aria-labelledby="odds-name">
        <h3 id="odds-name">Was it luck?</h3>
        <p>
          With different dice, this mech wins <strong>{wins} of {FIGHTS}</strong> fights against {names.enemy}.
        </p>
        <div className="bar" aria-hidden="true">
          <div style={{ width: `${(wins / FIGHTS) * 100}%` }} />
        </div>
        <p className="quiet">These {FIGHTS} fights use the same dice every time, so you can compare one build with another.</p>
      </section>

      <div className="buttons">
        <button type="button" className="main" onClick={onWorkshop}>
          Back to the workshop
        </button>
        <button type="button" onClick={onAgain}>
          Fight again
        </button>
        <button type="button" onClick={onReplay}>
          Watch the replay
        </button>
      </div>

      <section aria-labelledby="damage-name">
        <h3 id="damage-name">Where the damage went</h3>
        <p className="quiet">
          What each mech could have done with every weapon firing every round at its listed accuracy, and what stopped it.
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Damage</th>
              {SIDES.map((side) => (
                <th key={side} scope="col">
                  {names[side]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Possible</th>
              {SIDES.map((side) => (
                <td key={side}>{number(Math.round(sides[side].possible))}</td>
              ))}
            </tr>
            {shownLosses(report).map((loss) => (
              <tr key={loss}>
                <th scope="row">
                  {LOSS_NAMES[loss]}
                  <small className="quiet">{LOSS_HINTS[loss]}</small>
                </th>
                {SIDES.map((side) => {
                  const lost = Math.round(sides[side].lost[loss]);
                  return <td key={side}>{lost === 0 ? '0' : lost > 0 ? `−${number(lost)}` : `+${number(-lost)}`}</td>;
                })}
              </tr>
            ))}
            <tr className="sum">
              <th scope="row">Done</th>
              {SIDES.map((side) => (
                <td key={side}>{number(sides[side].done)}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </section>

      <section aria-labelledby="weapons-name">
        <h3 id="weapons-name">Weapons</h3>
        <div className="pair">
          {SIDES.map((side) => (
            <Weapons key={side} name={names[side]} report={sides[side]} />
          ))}
        </div>
      </section>

      <section aria-labelledby="lost-name">
        <h3 id="lost-name">Parts lost</h3>
        <div className="pair">
          {SIDES.map((side) => (
            <div key={side}>
              <h4>{names[side]}</h4>
              {sides[side].partsLost.length === 0 ? (
                <p className="quiet">Nothing lost.</p>
              ) : (
                <ul className="lost">
                  {sides[side].partsLost.map(({ round, location, destroyed, items }, index) => (
                    <li key={index}>
                      Round {round}: {destroyed ? `${LOCATION_NAMES[location]} destroyed` : LOCATION_NAMES[location]}
                      {items.length > 0 ? `, losing ${list(items.map(partLabel))}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
