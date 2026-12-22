// A line on a packing list. The whole row ticks it off, one-handed, and it
// answers without animation because you do this forty times in a row.

import type { ReactNode } from 'react';
import { CheckMark } from './Checkbox';

interface Props {
  label: string;
  /** Amount, set apart so you can scan down the column: "12 st". */
  amount?: string;
  meta?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Buttons beside the row, outside its tap area. */
  actions?: ReactNode;
}

export function CheckRow({ label, amount, meta, checked, onChange, disabled, actions }: Props) {
  return (
    <li className="flex min-h-14 items-center border-b border-line last:border-b-0">
      <label className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 py-2 ${disabled ? '' : 'cursor-pointer'}`}>
        <CheckMark size="lg" checked={checked} onChange={onChange} disabled={disabled} />
        <span className="min-w-0 flex-1 break-words">
          <span className={`block text-body ${checked ? 'text-muted line-through' : 'text-ink'}`}>{label}</span>
          {meta && <span className="block text-small text-muted">{meta}</span>}
        </span>
        {amount && <span className={`shrink-0 text-body font-medium ${checked ? 'text-muted' : 'text-ink'}`}>{amount}</span>}
      </label>
      {actions && <span className="flex shrink-0 items-center pr-2">{actions}</span>}
    </li>
  );
}
