// Label above, hint and error below, wired together. TextField, SelectField and
// TextArea build on this; use it directly for a control of your own.

import { useId, type ReactNode } from 'react';
import { IconAlert } from '../components/icons';

export interface FieldProps {
  label: string;
  hint?: ReactNode;
  /** What is wrong and how to fix it. */
  error?: string | null;
  /** Adds "(niet verplicht)" to the label. */
  optional?: boolean;
  /** For a field in a table whose column already carries the name. */
  hideLabel?: boolean;
  className?: string;
}

interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

/** 16px text, so iOS does not zoom in on focus. */
export const CONTROL_CLS =
  'w-full rounded-field border bg-surface px-3 text-body text-ink transition-colors duration-fast placeholder:text-muted disabled:border-line disabled:text-muted';
export const controlBorder = (error: unknown) => (error ? 'border-danger' : 'border-field hover:border-muted');

export function Field({
  label, hint, error, optional, hideLabel = false, className = '', children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-small font-medium text-prose'}>
        {label}{optional && <span className="font-normal text-muted"> (niet verplicht)</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && <p id={`${id}-hint`} className="text-small text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-small text-danger">
          <IconAlert size={16} className="mt-0.5 shrink-0" />{error}
        </p>
      )}
    </div>
  );
}
