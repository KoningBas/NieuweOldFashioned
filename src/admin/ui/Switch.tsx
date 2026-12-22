import { useId } from 'react';

interface Props {
  label: string;
  description?: string;
  /** For a switch in a row that already shows what it is about. */
  hideLabel?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, description, hideLabel = false, checked, onChange, disabled }: Props) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-description` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group inline-flex min-h-11 min-w-11 items-center gap-4 rounded-field text-left disabled:pointer-events-none ${hideLabel ? 'justify-center' : 'w-full justify-between'}`}
    >
      <span className={hideLabel ? 'sr-only' : 'min-w-0'}>
        <span id={`${id}-label`} className="block text-body text-ink group-disabled:text-muted">{label}</span>
        {description && <span id={`${id}-description`} className="block text-small text-muted">{description}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors duration-fast group-disabled:opacity-50 ${
          checked ? 'border-gold bg-gold' : 'border-field bg-surface-raised group-hover:border-muted'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-transform duration-fast ease-out ${
            checked ? 'translate-x-5 bg-on-gold' : 'bg-prose'
          }`}
        />
      </span>
    </button>
  );
}
