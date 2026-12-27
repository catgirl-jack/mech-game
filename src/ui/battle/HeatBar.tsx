import { isHot } from '../../engine/heat';
import type { Mech } from '../../engine/battle/state';

export function HeatBar({ mech }: { mech: Mech }) {
  const { heat, stats } = mech;
  const note = mech.shutDown ? 'shut down' : heat > stats.heatLimit ? 'will shut down' : isHot(heat, stats.heatLimit) ? 'running hot' : '';
  return (
    <div>
      <p className="heat">
        <span>Heat</span>
        <span>
          {heat} of {stats.heatLimit}
          {note ? `, ${note}` : ''}. Cools {stats.cooling} a turn
        </span>
      </p>
      <div className={isHot(heat, stats.heatLimit) ? 'bar hot' : 'bar'} aria-hidden="true">
        <div style={{ width: `${Math.min(100, (heat / stats.heatLimit) * 100)}%` }} />
      </div>
    </div>
  );
}
