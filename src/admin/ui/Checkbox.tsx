import type { ReactNode } from 'react';
import { IconCheck } from '../components/icons';

/** The square itself. Lives inside a <label> that provides the tap area. */
export function CheckMark({ checked, onChange, disabled, size = 'md' }: {
  checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'h-7 w-7' : 'h-5 w-5';
  return (
    <span className={`relative inline-flex shrink-0 ${box}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className={`peer appearance-none rounded-control border-2 border-field bg-surface transition-colors duration-fast checked:border-gold checked:bg-gold disabled:opacity-50 ${box}`}
      />
      <IconCheck
        size={size === 'lg' ? 20 : 14}
        strokeWidth={3}
        className="pointer-events-none absolute inset-0 m-auto hidden text-on-gold peer-checked:block"
      />
    </span>
  );
}

interface Props {
  label: ReactNode;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Checkbox({ label, description, checked, onChange, disabled }: Props) {
  return (
    <label className={`flex min-h-11 items-center gap-3 py-2 ${disabled ? 'text-muted' : 'cursor-pointer text-ink'}`}>
      <CheckMark checked={checked} onChange={onChange} disabled={disabled} />
      <span className="min-w-0 text-body">
        {label}
        {description && <span className="block text-small text-muted">{description}</span>}
      </span>
    </label>
  );
}
