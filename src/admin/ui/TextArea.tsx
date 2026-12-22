import type { TextareaHTMLAttributes } from 'react';
import { CONTROL_CLS, controlBorder, Field, type FieldProps } from './Field';

interface Props extends FieldProps, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'className'> {
  value: string;
  onChange: (value: string) => void;
}

export function TextArea({ label, hint, error, optional, hideLabel, className, value, onChange, rows = 3, ...input }: Props) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel} className={className}>
      {(control) => (
        <textarea
          {...input}
          {...control}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`min-h-11 py-2.5 ${CONTROL_CLS} ${controlBorder(error)}`}
        />
      )}
    </Field>
  );
}
