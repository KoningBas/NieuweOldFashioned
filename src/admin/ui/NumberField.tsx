// A number typed the Dutch way. The caller gets a number, or null while the
// text is not one: never 0 or NaN by accident. What is wrong shows at the field
// once you leave it.

import { useState } from 'react';
import { numberText, readNumber, type NumberRule } from '../lib/numbers';
import type { FieldProps } from './Field';
import { TextField } from './TextField';

interface Props extends Omit<FieldProps, 'error'>, NumberRule {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Writes 8.5 as "8,50". */
  money?: boolean;
  /** Show what is wrong without waiting for the field to be left. */
  showErrors?: boolean;
  /** The form saves by itself, so an error also says this field did not. */
  autosaved?: boolean;
  suffix?: string;
  readOnly?: boolean;
}

export function NumberField({
  value, onChange, decimals = 0, min, max, money, showErrors = false, autosaved = false, ...field
}: Props) {
  const [text, setText] = useState(() => numberText(value, money));
  const [reported, setReported] = useState(value);
  const [left, setLeft] = useState(false);
  // Changed from outside, for example because a save was turned back.
  if (value !== reported) {
    setReported(value);
    setText(numberText(value, money));
  }

  const { error } = readNumber(text, { decimals, min, max });
  const shown = error && (left || showErrors) ? error : null;

  return (
    <TextField
      {...field}
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={text}
      error={shown && autosaved ? `${shown} Dit veld is nog niet opgeslagen.` : shown}
      onChange={(next) => {
        const reading = readNumber(next, { decimals, min, max });
        setText(next);
        setReported(reading.value);
        onChange(reading.value);
      }}
      onBlur={() => {
        setLeft(true);
        if (value !== null) setText(numberText(value, money));
      }}
    />
  );
}
