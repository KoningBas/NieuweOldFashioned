// Pick one of a few. Native radios, so arrow keys and the screen reader's
// "2 van 3" come from the browser. For switching page content, use Tabs.

import { useId } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; count?: number }[];
  className?: string;
}

export function Segmented<T extends string>({ label, value, onChange, options, className = '' }: Props<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex max-w-full gap-1 overflow-x-auto rounded-field border border-line bg-surface-elevated p-1 ${className}`}
    >
      {options.map((o) => (
        <label
          key={o.value}
          className={`relative flex min-h-11 flex-auto cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3 text-small transition-colors duration-fast has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-gold-light ${
            o.value === value ? 'bg-gold/15 font-semibold text-gold-light' : 'font-medium text-prose hover:bg-surface-raised hover:text-ink'
          }`}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={o.value === value}
            onChange={() => onChange(o.value)}
            className="absolute inset-0 cursor-pointer appearance-none outline-none"
          />
          {o.label}
          {o.count !== undefined && <span className={o.value === value ? '' : 'text-muted'}>{o.count}</span>}
        </label>
      ))}
    </div>
  );
}
