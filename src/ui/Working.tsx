import type { ReactNode } from 'react';
import type { Stat } from '../engine/stat';
import { number, quantity, signed } from './format';

/** A stat that opens to show how it was worked out. */
export function Working({ stat, children }: { stat: Stat; children: ReactNode }) {
  return (
    <details className="working">
      <summary>{children}</summary>
      <table>
        <caption>How {stat.label.toLowerCase()} is worked out</caption>
        <tbody>
          {stat.parts.map((part, index) => (
            <tr key={`${part.label} ${index}`}>
              <th scope="row">
                {part.label}
                {part.working ? <span className="quiet"> {part.working}</span> : null}
              </th>
              <td>{index === 0 ? number(part.value) : signed(part.value)}</td>
            </tr>
          ))}
          <tr className="sum">
            <th scope="row">{stat.label}</th>
            <td>{quantity(stat.value, stat.unit)}</td>
          </tr>
        </tbody>
      </table>
    </details>
  );
}
