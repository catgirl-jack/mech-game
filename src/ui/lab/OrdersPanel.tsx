import { shareOf } from '../../engine/heat';
import { AIM_PENALTY, AIM_SHARE, type Aim } from '../../engine/hit';
import { ORDER_LIMITS, type Orders } from '../../engine/orders';
import { WITHDRAW_ROUNDS } from '../../engine/fight';
import { Slider } from '../Slider';

const AIM_NAMES: Record<Aim, string> = { any: 'Anywhere', torso: 'Torso', arms: 'Arms', legs: 'Legs' };

interface Props {
  orders: Orders;
  heatLimit: number;
  onChange: (orders: Orders) => void;
}

export function OrdersPanel({ orders, heatLimit, onChange }: Props) {
  const slider = (field: 'range' | 'heat' | 'retreat', label: string, value: string, step: number, hint: string) => (
    <Slider
      {...{ label, hint, step }}
      {...ORDER_LIMITS[field]}
      reading={value}
      value={orders[field]}
      onChange={(next) => onChange({ ...orders, [field]: next })}
    />
  );

  return (
    <section aria-labelledby="orders-name" className="orders">
      <h2 id="orders-name">Orders</h2>
      {slider('range', 'Fight at', `${orders.range} m`, 10, 'Your mech walks to this distance and tries to hold it.')}
      <fieldset>
        <legend>Aim for</legend>
        <div className="choices">
          {(Object.keys(AIM_NAMES) as Aim[]).map((aim) => (
            <label key={aim}>
              <input type="radio" name="aim" checked={orders.aim === aim} onChange={() => onChange({ ...orders, aim })} />
              <span>{AIM_NAMES[aim]}</span>
            </label>
          ))}
        </div>
        <small className="quiet">
          {orders.aim === 'any'
            ? 'Hits land wherever they land.'
            : `${AIM_PENALTY}% harder to hit, but ${AIM_SHARE}% of hits land where you aim.`}
        </small>
      </fieldset>
      {slider(
        'heat',
        'Run up to',
        `${orders.heat}% heat`,
        10,
        orders.heat > 100
          ? `Up to ${shareOf(heatLimit, orders.heat)} heat. Over ${heatLimit}, your mech shuts down until it cools.`
          : `Holds fire to stay at or under ${shareOf(heatLimit, orders.heat)} of ${heatLimit} heat.`,
      )}
      {slider(
        'retreat',
        'Withdraw',
        orders.retreat === 0 ? 'Never' : `At ${orders.retreat}% torso`,
        5,
        orders.retreat === 0
          ? 'Fights to the end.'
          : `Getting away takes ${WITHDRAW_ROUNDS} rounds without firing, and counts as a loss.`,
      )}
    </section>
  );
}
