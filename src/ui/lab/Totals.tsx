import type { BuildReport, Limit } from '../../engine/build';
import { number, quantity } from '../format';
import { Working } from '../Working';

function LimitRow({ label, limit: { used, limit } }: { label: string; limit: Limit }) {
  const over = used.value > limit.value;
  return (
    <div className={over ? 'total over' : 'total'}>
      <Working stat={used}>
        <span className="total-name">{label}</span>
        <span className="total-value">
          {number(used.value)} of {quantity(limit.value, limit.unit === 'power' ? '' : limit.unit).trim()}
          {over ? ', over the limit' : ''}
        </span>
      </Working>
      <div className="bar" aria-hidden="true">
        <div style={{ width: `${Math.min(100, (used.value / Math.max(1, limit.value)) * 100)}%` }} />
      </div>
    </div>
  );
}

export function Totals({ report }: { report: BuildReport }) {
  const { heat, cooling, speed, cost } = report;
  const extra = heat.value - cooling.value;
  return (
    <section aria-labelledby="totals-name" className="totals">
      <h2 id="totals-name">The numbers</h2>
      <p className="quiet">Open any line to see how it is worked out.</p>
      <LimitRow label="Weight" limit={report.weight} />
      <LimitRow label="Power" limit={report.power} />
      <div className="total">
        <Working stat={heat}>
          <span className="total-name">Heat, firing everything</span>
          <span className="total-value">{number(heat.value)} a turn</span>
        </Working>
      </div>
      <div className="total">
        <Working stat={cooling}>
          <span className="total-name">Cooling</span>
          <span className="total-value">{number(cooling.value)} a turn</span>
        </Working>
        <p className="quiet">
          {extra > 0
            ? `Firing everything warms this mech by ${extra} a turn.`
            : 'This mech can fire everything and stay cool.'}
        </p>
      </div>
      <div className="total">
        <Working stat={speed}>
          <span className="total-name">Stride</span>
          <span className="total-value">{quantity(speed.value, 'tiles')} per action point</span>
        </Working>
      </div>
      <div className="total">
        <Working stat={cost}>
          <span className="total-name">Cost</span>
          <span className="total-value">{number(cost.value)} credits</span>
        </Working>
      </div>
    </section>
  );
}
