import { useEffect, useMemo, useState } from 'react';
import { LOCATIONS, type Location } from '../../content/schema';
import { SIDES, type Fight, type FighterState, type FightSetup, type Side } from '../../engine/fight';
import { explain } from '../../engine/stat';
import { findChassis } from '../lab/builds';
import { MechDiagram, type PartState } from '../MechDiagram';
import { Slider } from '../Slider';
import { describeSide } from './describe';
import { Field } from './Field';

/** How long one round stays on screen at normal speed, in milliseconds. */
const ROUND_TIME = 1600;
const SPEEDS = [1, 2, 4] as const;

function partsOf(setup: FightSetup, side: Side, { condition }: FighterState): Record<Location, PartState> {
  const { build } = setup[side];
  const { structure } = findChassis(build.chassis);
  return Object.fromEntries(
    LOCATIONS.map((location): [Location, PartState] => {
      const armour = condition.armour[location];
      const left = condition.structure[location];
      if (left === 0) return [location, { level: 0, state: 'gone', value: '0' }];
      if (armour === 0) return [location, { level: left / structure[location], state: 'bare', value: String(left) }];
      return [location, { level: armour / build.armour[location], state: 'armoured', value: String(armour) }];
    }),
  ) as Record<Location, PartState>;
}

export function Battle({ fight, onFinish }: { fight: Fight; onFinish: () => void }) {
  const { setup, states, rounds } = fight;
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const ended = round === rounds;

  useEffect(() => {
    if (!playing || ended) return;
    const timer = window.setTimeout(() => setRound(round + 1), ROUND_TIME / speed);
    return () => window.clearTimeout(timer);
  }, [playing, ended, round, speed]);

  const lines = useMemo(() => {
    const [before, after] = [states[round - 1], states[round]];
    if (!before || !after) return null;
    return Object.fromEntries(SIDES.map((side) => [side, describeSide(side, setup, before, after)])) as Record<
      Side,
      ReturnType<typeof describeSide>
    >;
  }, [states, round, setup]);

  const state = states[round];
  if (!state) return null;
  const stepTo = (next: number) => {
    setPlaying(false);
    setRound(Math.max(0, Math.min(rounds, next)));
  };

  return (
    <section className="battle" aria-labelledby="battle-name">
      <header>
        <h2 id="battle-name">
          {setup.player.name} against {setup.enemy.name}
        </h2>
        <p className="quiet">
          Round {round} of {rounds}
        </p>
      </header>

      <Field setup={setup} state={state} />

      <div className="controls">
        <button type="button" onClick={() => stepTo(round - 1)} disabled={round === 0}>
          Back
        </button>
        <button
          type="button"
          className="main"
          onClick={() => {
            if (ended) setRound(0);
            setPlaying(ended || !playing);
          }}
        >
          {ended ? 'Watch again' : playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => stepTo(round + 1)} disabled={ended}>
          Next
        </button>
        <div className="choices" role="radiogroup" aria-label="Speed">
          {SPEEDS.map((choice) => (
            <label key={choice}>
              <input type="radio" name="speed" checked={speed === choice} onChange={() => setSpeed(choice)} />
              <span>{choice}×</span>
            </label>
          ))}
        </div>
        <button type="button" onClick={onFinish}>
          {ended ? 'See the report' : 'Skip to the report'}
        </button>
        <Slider label="Round" reading={`${round} of ${rounds}`} value={round} min={0} max={rounds} onChange={stepTo} />
      </div>

      <div className="fighters">
        {SIDES.map((side) => {
          const chassis = findChassis(setup[side].build.chassis);
          const { heat, shutDown } = state[side];
          return (
            <article key={side} className={side}>
              <h3>{setup[side].name}</h3>
              <MechDiagram chassis={chassis} parts={partsOf(setup, side, state[side])} title={setup[side].name} />
              <p className="heat">
                <span>Heat</span>
                <b>
                  {heat} of {chassis.heatLimit}
                  {shutDown ? ', shut down' : ''}
                </b>
              </p>
              <div className={heat > chassis.heatLimit ? 'bar hot over' : 'bar hot'} aria-hidden="true">
                <div style={{ width: `${Math.min(100, (heat / chassis.heatLimit) * 100)}%` }} />
              </div>
              {lines ? (
                <ul className="log">
                  {lines[side].map(({ text, chance, important }, index) => (
                    <li key={index} className={important ? 'important' : undefined}>
                      {chance ? (
                        <details>
                          <summary>
                            {text} <span className="quiet">{chance.value}% chance</span>
                          </summary>
                          <p className="quiet">{explain(chance)}</p>
                        </details>
                      ) : (
                        text
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="log quiet">The fight has not started.</p>
              )}
            </article>
          );
        })}
      </div>
      <p className="legend quiet">
        Grey-green is armour. Yellow with a dashed edge means the armour is gone and the structure is taking damage. Red
        hatching means destroyed.
      </p>
    </section>
  );
}
