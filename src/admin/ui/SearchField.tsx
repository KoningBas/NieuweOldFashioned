import { useId, useRef } from 'react';
import { IconSearch, IconX } from '../components/icons';
import { CONTROL_CLS, controlBorder } from './Field';
import { IconButton } from './IconButton';

interface Props {
  /** Read out by screen readers; the placeholder shows what you can look for. */
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function SearchField({ label, placeholder, value, onChange, className = '' }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div role="search" className={`relative flex items-center ${className}`}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <IconSearch size={18} className="pointer-events-none absolute left-3 text-muted" />
      <input
        ref={input}
        id={id}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 appearance-none pl-10 pr-11 ${CONTROL_CLS} ${controlBorder(false)} [&::-webkit-search-cancel-button]:hidden`}
      />
      {value && (
        <IconButton
          label="Zoekterm wissen"
          icon={IconX}
          className="absolute right-0"
          onClick={() => { onChange(''); input.current?.focus(); }}
        />
      )}
    </div>
  );
}
