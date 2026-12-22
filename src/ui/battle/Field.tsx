import { ESCAPE, type FightSetup, type FightState } from '../../engine/fight';

/** The ground between the two mechs, drawn to scale. */
export function Field({ setup, state }: { setup: FightSetup; state: FightState }) {
  const { distance } = state;
  const shown = Math.min(distance, ESCAPE);
  const middle = 300;
  const half = (shown / ESCAPE) * 270;
  return (
    <svg className="field" viewBox="0 0 600 64" role="img" aria-label={`${distance} metres apart`}>
      {Array.from({ length: 11 }, (_, index) => (
        <line key={index} x1={30 + index * 54} x2={30 + index * 54} y1="40" y2={index % 5 === 0 ? 54 : 48} />
      ))}
      <line x1="30" x2="570" y1="40" y2="40" />
      <line className="gap" x1={middle - half} x2={middle + half} y1="40" y2="40" />
      <path className="player" d="M0 0L-8 -16H8Z" style={{ transform: `translate(${middle - half}px, 38px)` }} />
      <path className="enemy" d="M0 0L-8 -16H8Z" style={{ transform: `translate(${middle + half}px, 38px)` }} />
      <text x={middle} y="18">
        {distance} m
      </text>
      <text className="near" x="30" y="18">
        {setup.player.name}
      </text>
      <text className="far" x="570" y="18">
        {setup.enemy.name}
      </text>
    </svg>
  );
}
