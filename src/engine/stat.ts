/** A number that can explain itself. Players can always see where a stat came from. */
export interface Stat {
  label: string;
  value: number;
  unit: string;
  /** What was added together to reach the value. */
  parts: readonly StatPart[];
}

export interface StatPart {
  label: string;
  value: number;
  /** The working, where a part is itself a sum such as "120 points × 10 kg". */
  working?: string;
}

/** Adds parts into a stat, so that the working and the total can never disagree. */
export function total(label: string, unit: string, parts: readonly StatPart[]): Stat {
  return { label, unit, parts, value: parts.reduce((sum, part) => sum + part.value, 0) };
}

/** Writes a stat out in full, for example "Weight: 9000 (Frame) + 4000 (Cannon) = 13000 kg". */
export function explain(stat: Stat): string {
  const result = `${stat.value} ${stat.unit}`;
  if (stat.parts.length === 0) return `${stat.label}: ${result}`;
  const working = stat.parts.map((part) => `${part.value} (${part.label}${part.working ? `, ${part.working}` : ''})`);
  return `${stat.label}: ${working.join(' + ')} = ${result}`;
}
