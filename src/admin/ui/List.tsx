// Rows on one surface. The row's link covers the whole row; buttons in
// `actions` sit above it, so tapping them does not open the row.

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from '../components/icons';

export function List({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="rounded-card border border-line bg-surface-elevated">
      {children}
    </ul>
  );
}

interface RowProps {
  title: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  /** Keeps `leading` beside the first line of a tall row. */
  leadingAt?: 'middle' | 'top';
  /** Status or amount at the end of the row. */
  trailing?: ReactNode;
  actions?: ReactNode;
  /** Opens a screen… */
  to?: string;
  /** Goes along with `to`: what the next screen should know. */
  state?: unknown;
  /** …or does something here. */
  onClick?: () => void;
}

const COVER =
  "text-left outline-none after:absolute after:inset-0 after:rounded-field focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-gold-light";

export function ListRow({ title, meta, leading, leadingAt = 'middle', trailing, actions, to, state, onClick }: RowProps) {
  const interactive = Boolean(to || onClick);
  return (
    <li
      className={`relative flex min-h-14 flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-4 py-3 transition-colors duration-fast first:rounded-t-card last:rounded-b-card last:border-b-0 ${
        interactive ? 'hover:bg-surface-raised' : ''
      }`}
    >
      {/* Wide enough for the title beside `leading`, or `actions` lands on top of it. */}
      <div className={`flex flex-1 items-center gap-4 ${leading ? 'min-w-52' : 'min-w-36'}`}>
        {leading && <div className={`shrink-0 ${leadingAt === 'top' ? 'self-start' : ''}`}>{leading}</div>}
        {/* A long name and a status do not fit side by side on a phone; the
            status then goes below. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className="min-w-36 flex-1 break-words">
            <div className="text-body font-medium text-ink">
              {to ? <Link to={to} state={state} className={COVER}>{title}</Link>
                : onClick ? <button type="button" onClick={onClick} className={`max-w-full break-words ${COVER}`}>{title}</button>
                : title}
            </div>
            {meta && <div className="text-small text-muted">{meta}</div>}
          </div>
          {trailing && <div className="shrink-0">{trailing}</div>}
        </div>
        {to && !actions && <IconChevronRight size={18} className="shrink-0 text-muted" />}
      </div>
      {actions && <div className="relative ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </li>
  );
}
