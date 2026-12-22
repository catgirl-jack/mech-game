import { useId } from 'react';

interface Props {
  label: string;
  /** A fuller name for screen readers, where the label alone would be repeated on the page. */
  name?: string;
  reading: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export function Slider({ label, name = label, reading, hint, value, min, max, step = 1, onChange }: Props) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <b>{reading}</b>
      <input
        id={id}
        type="range"
        aria-label={name}
        aria-valuetext={reading}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...{ value, min, max, step }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? (
        <small id={`${id}-hint`} className="quiet">
          {hint}
        </small>
      ) : null}
    </div>
  );
}
