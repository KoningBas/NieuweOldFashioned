import type { InputHTMLAttributes, Ref } from 'react';
import { CONTROL_CLS, controlBorder, Field, type FieldProps } from './Field';

interface Props extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'className' | 'prefix'> {
  value: string | number;
  onChange: (value: string) => void;
  /** Unit in front of or behind the value: €, km, dagen. */
  prefix?: string;
  suffix?: string;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, hint, error, optional, hideLabel, className, value, onChange, prefix, suffix, ref, ...input }: Props) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional} hideLabel={hideLabel} className={className}>
      {(control) => (
        <span className="relative flex items-center">
          {prefix && <span aria-hidden="true" className="pointer-events-none absolute left-3 text-body text-muted">{prefix}</span>}
          <input
            {...input}
            {...control}
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`h-11 ${CONTROL_CLS} ${input.readOnly ? 'cursor-default border-line read-only:bg-transparent read-only:text-muted' : controlBorder(error)} ${prefix ? 'pl-8' : ''} ${suffix ? 'pr-20 text-right' : ''}`}
          />
          {suffix && <span aria-hidden="true" className="pointer-events-none absolute right-3 text-body text-muted">{suffix}</span>}
        </span>
      )}
    </Field>
  );
}
