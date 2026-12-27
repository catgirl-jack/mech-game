const plain = new Intl.NumberFormat('en-GB');

export const number = (value: number) => plain.format(value);

const UNITS: Record<string, [one: string, many: string]> = {
  tiles: ['tile', 'tiles'],
  slots: ['slot', 'slots'],
  points: ['point', 'points'],
  credits: ['credit', 'credits'],
};

/** Writes a value with its unit, such as "1 slot" or "15,300 kg". */
export function quantity(value: number, unit: string) {
  const [one, many] = UNITS[unit] ?? [unit, unit];
  return `${number(value)}${unit === '%' ? '' : ' '}${value === 1 ? one : many}`;
}

export const signed = (value: number) => (value < 0 ? `−${number(-value)}` : `+${number(value)}`);
