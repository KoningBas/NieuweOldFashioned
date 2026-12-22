import type { SelectHTMLAttributes } from 'react';
import { IconChevronDown } from '../components/icons';
import { CONTROL_CLS, controlBorder, Field, type FieldProps } from './Field';

interface Props<T extends string> extends FieldProps, Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'className'> {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}

export function SelectField<T extends string>({
  label, hint, error, optional, hideLabel, className, value, onChange, options, ...select
}: Props<T>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel} className={className}>
      {(control) => (
        <span className="relative flex items-center">
          <select
            {...select}
            {...control}
            value={value}
            onChange={(e) => onChange(e.target.value as T)}
            className={`h-11 appearance-none truncate pr-10 ${CONTROL_CLS} ${controlBorder(error)}`}
          >
            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <IconChevronDown size={18} className="pointer-events-none absolute right-3 text-prose" />
        </span>
      )}
    </Field>
  );
}
