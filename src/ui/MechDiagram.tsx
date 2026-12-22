import { useId } from 'react';
import { LOCATIONS, type Chassis, type Location } from '../content/schema';
import { LOCATION_NAMES } from '../engine/build';

export interface PartState {
  /** How full to draw the part, from 0 to 1. */
  level: number;
  /** Armour is holding, only the structure is left, or the part is gone. */
  state: 'armoured' | 'bare' | 'gone';
  /** The number printed on the part. */
  value: string;
}

/** The size of each part by weight class, so that a light mech looks light. */
const BUILDS = {
  light: { torso: [54, 62], arm: [20, 66], leg: [20, 88], head: [26, 20], gap: 5 },
  medium: { torso: [72, 74], arm: [28, 80], leg: [28, 82], head: [30, 22], gap: 5 },
  heavy: { torso: [92, 84], arm: [36, 92], leg: [38, 74], head: [30, 20], gap: 5 },
} as const;

function shapes(weightClass: Chassis['weightClass']) {
  const { torso, arm, leg, head, gap } = BUILDS[weightClass];
  const middle = 110;
  const top = 14 + head[1] + gap;
  const hips = top + torso[1] + gap;
  const [left, right] = [middle - torso[0] / 2, middle + torso[0] / 2];
  const armPath = (x: number, outward: number) => {
    const [near, far] = [x, x + outward * arm[0]];
    return `M${near} ${top + 4}L${far} ${top + 12}V${top + arm[1] - 10}L${far - outward * 5} ${top + arm[1]}H${near + outward * 5}L${near} ${top + arm[1] - 12}Z`;
  };
  const legPath = (x: number, outward: number) =>
    `M${x} ${hips}H${x + outward * leg[0]}L${x + outward * (leg[0] + 4)} ${hips + leg[1] * 0.55}L${x + outward * leg[0]} ${hips + leg[1] - 10}L${x + outward * (leg[0] + 9)} ${hips + leg[1]}H${x - outward * 1}L${x + outward * 4} ${hips + leg[1] * 0.5}Z`;
  const paths: Record<Location, string> = {
    head: `M${middle - head[0] / 2 + 5} 14H${middle + head[0] / 2 - 5}L${middle + head[0] / 2} ${14 + head[1]}H${middle - head[0] / 2}Z`,
    torso: `M${left + 8} ${top}H${right - 8}L${right} ${top + 12}L${right - 7} ${top + torso[1]}H${left + 7}L${left} ${top + 12}Z`,
    leftArm: armPath(left - gap, -1),
    rightArm: armPath(right + gap, 1),
    legs: `${legPath(middle - 5, -1)}${legPath(middle + 5, 1)}`,
  };
  const boxes: Record<Location, { y: number; height: number; x: number; labelY: number }> = {
    head: { y: 14, height: head[1], x: middle, labelY: 14 + head[1] / 2 },
    torso: { y: top, height: torso[1], x: middle, labelY: top + torso[1] / 2 },
    leftArm: { y: top + 4, height: arm[1] - 4, x: left - gap - arm[0] / 2, labelY: top + arm[1] / 2 },
    rightArm: { y: top + 4, height: arm[1] - 4, x: right + gap + arm[0] / 2, labelY: top + arm[1] / 2 },
    legs: { y: hips, height: leg[1], x: middle, labelY: hips + leg[1] + 14 },
  };
  return { paths, boxes, height: hips + leg[1] + 24 };
}

export function MechDiagram({ chassis, parts, title }: { chassis: Chassis; parts: Record<Location, PartState>; title: string }) {
  const id = useId();
  const { paths, boxes, height } = shapes(chassis.weightClass);
  const describe = LOCATIONS.map((location) => `${LOCATION_NAMES[location]} ${parts[location].state === 'gone' ? 'destroyed' : parts[location].value}`);
  return (
    <svg className="mech" viewBox={`0 0 220 ${height}`} role="img" aria-label={`${title}. ${describe.join(', ')}.`}>
      <defs>
        <pattern id={`${id}-gone`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2" height="6" className="mech-hatch" />
        </pattern>
        {LOCATIONS.map((location) => (
          <clipPath key={location} id={`${id}-${location}`}>
            <path d={paths[location]} />
          </clipPath>
        ))}
      </defs>
      {LOCATIONS.map((location) => {
        const { level, state, value } = parts[location];
        const box = boxes[location];
        const filled = box.height * Math.max(0, Math.min(1, level));
        return (
          <g key={location} className={`mech-part ${state}`}>
            <path d={paths[location]} className="mech-base" />
            {state === 'gone' ? <path d={paths[location]} fill={`url(#${id}-gone)`} /> : null}
            {state === 'gone' ? null : (
              <rect
                className="mech-level"
                clipPath={`url(#${id}-${location})`}
                x="0"
                width="220"
                y={box.y + box.height - filled}
                height={filled}
              />
            )}
            <path d={paths[location]} className="mech-edge" />
            <text x={box.x} y={box.labelY} className={location === 'legs' ? 'outside' : undefined}>
              {state === 'gone' ? '✕' : value}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
