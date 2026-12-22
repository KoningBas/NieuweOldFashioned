import type { ButtonHTMLAttributes, Ref } from 'react';
import type { IconType } from './Button';
import { Spinner } from './Spinner';

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  /** What it does, for screen readers and as a tooltip. */
  label: string;
  icon: IconType;
  tone?: 'neutral' | 'danger';
  busy?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, icon: Icon, tone = 'neutral', busy = false, className = '', onClick, ...rest }: Props) {
  return (
    <button
      type="button"
      title={label}
      {...rest}
      aria-label={label}
      aria-disabled={busy || undefined}
      onClick={(e) => { if (!busy) onClick?.(e); }}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-field text-prose transition-colors duration-fast hover:bg-surface-raised active:bg-line disabled:pointer-events-none disabled:text-field ${
        tone === 'danger' ? 'hover:text-danger' : 'hover:text-ink'
      } ${className}`}
    >
      {busy ? <Spinner /> : <Icon size={20} />}
    </button>
  );
}
