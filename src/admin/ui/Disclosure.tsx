// A row that opens to more. The panel mounts only while open, so a list of
// twenty packages does not fetch twenty templates.

import { useId, useState, type ReactNode } from 'react';
import { IconChevronRight } from '../components/icons';

interface Props {
  /** Rendered inside the toggle button, right of the chevron. */
  summary: ReactNode;
  /** Beside the toggle: a button cannot contain a button. */
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function Disclosure({ summary, actions, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <>
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-field px-4 py-3 text-left transition-colors duration-fast hover:bg-surface-raised focus-visible:-outline-offset-2"
        >
          <IconChevronRight size={18} className={`shrink-0 text-muted transition-transform duration-base ease-out ${open ? 'rotate-90' : ''}`} />
          <span className="min-w-0 flex-1">{summary}</span>
        </button>
        {actions}
      </div>
      {open && <div id={panelId} className="border-t border-line px-4 py-4">{children}</div>}
    </>
  );
}
