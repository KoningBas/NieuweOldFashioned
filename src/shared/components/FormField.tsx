import { useId, type ReactNode } from 'react';
import { ContactText } from './ContactText';

interface ControlProps {
  id: string;
  className: string;
  'aria-required': boolean | undefined;
  'aria-invalid': boolean | undefined;
  'aria-describedby': string | undefined;
}

interface Props {
  label: string;
  /** Adds "(optioneel)" to the label. Every other field is required. */
  optional?: boolean;
  hint?: ReactNode;
  /** For a hint the placeholder already shows: screen readers only. */
  hintHidden?: boolean;
  error?: string;
  labelClassName?: string;
  className?: string;
  /** Draws the control; spread the props it gets on the input or textarea. */
  children: (control: ControlProps) => ReactNode;
}

const CONTROL =
  'block w-full rounded-field border bg-surface px-4 py-3 text-base text-white [color-scheme:dark] placeholder:text-muted md:px-5 md:py-3.5 md:text-lg';

/** Label above, explanation and error below, tied to the control for screen readers. */
export function FormField({
  label, optional = false, hint, hintHidden, error, labelClassName = 'mb-2 text-sm md:mb-3 md:text-lg', className = '', children,
}: Props) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');

  return (
    <div className={className}>
      <label htmlFor={id} className={`block text-white ${labelClassName}`}>
        {label}
        {optional && ' (optioneel)'}
      </label>
      {children({
        id,
        className: `${CONTROL} ${error ? 'border-danger' : 'border-field'}`,
        'aria-required': !optional || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      {hint && (
        <p id={`${id}-hint`} className={hintHidden ? 'sr-only' : 'mt-2 text-sm leading-copy text-prose md:text-base'}>{hint}</p>
      )}
    </div>
  );
}

/** Also for a choice that is not a field of its own, such as the calendar. */
export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-2 flex gap-2 text-sm leading-normal text-danger md:text-base">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-1 h-[1.1em] w-[1.1em] shrink-0">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
      <span>
        <ContactText>{children}</ContactText>
      </span>
    </p>
  );
}
