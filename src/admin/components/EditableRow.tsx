// One line of a recipe or packing template: closed it reads as a sentence, open
// it shows its fields. The same at every width, so nothing scrolls sideways.

import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Disclosure } from '../ui/Disclosure';
import { Facts } from '../ui/Facts';
import { IconTrash } from './icons';

interface Props {
  name: string;
  /** Shown while there is no name yet. */
  unnamed: string;
  meta: string[];
  amount: string;
  /** What the amount is counted by: "per cocktail". */
  basis: string;
  /** What is missing. Takes the place of the amount. */
  problem?: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  onRemove: () => void;
  /** A new row: put the cursor in its first field. */
  fresh: boolean;
  children: ReactNode;
}

export function EditableRow({ name, unnamed, meta, amount, basis, problem, open, onToggle, onRemove, fresh, children }: Props) {
  const fields = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fresh) fields.current?.querySelector('input')?.focus();
  }, [fresh]);

  return (
    <li className="border-b border-line last:border-b-0">
      <Disclosure
        open={open}
        onToggle={onToggle}
        summary={(
          <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <span className="min-w-0 flex-1 basis-32 break-words">
              <span className={`block text-body font-medium ${name ? 'text-ink' : 'text-muted'}`}>{name || unnamed}</span>
              <span className="block text-small text-muted"><Facts items={meta} /></span>
            </span>
            {problem ? <span className="text-small text-danger">{problem}</span> : (
              <span className="text-right">
                <span className="block text-body text-ink">{amount}</span>
                <span className="block text-small text-muted">{basis}</span>
              </span>
            )}
          </span>
        )}
      >
        <div ref={fields} className="grid gap-4 sm:grid-cols-2">{children}</div>
        <Button variant="quiet" icon={IconTrash} className="-ml-4 mt-3" onClick={onRemove}>Verwijderen</Button>
      </Disclosure>
    </li>
  );
}
