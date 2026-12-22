import { useEffect, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronLeft } from '../components/icons';

interface Props {
  title: string;
  back?: {
    to: string;
    label: string;
    /** Leave it out where the sidebar already shows the way. */
    narrowOnly?: boolean;
    /** Prevent the default to go back in another way. */
    onClick?: (e: MouseEvent) => void;
  };
  /** One line under the title: what, when, status. */
  meta?: ReactNode;
  /** Actions for the whole page, beside the title. */
  actions?: ReactNode;
  /** On a phone the actions get a full row of their own. */
  fillActions?: boolean;
}

export function PageHeader({ title, back, meta, actions, fillActions = false }: Props) {
  useEffect(() => { document.title = `${title} · The Old Fashioned`; }, [title]);
  return (
    <header className="mb-6">
      {back && (
        <Link
          to={back.to}
          onClick={back.onClick}
          className={`-ml-2 mb-1 inline-flex min-h-11 items-center gap-1 rounded-field pl-1 pr-3 text-body text-prose transition-colors duration-fast hover:text-ink ${back.narrowOnly ? 'lg:hidden' : ''}`}
        >
          <IconChevronLeft size={20} />{back.label}
        </Link>
      )}
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {/* The shell moves focus here when the screen changes. */}
        <div className="min-w-0">
          <h1 tabIndex={-1} className="break-words text-heading outline-none md:text-display">{title}</h1>
          {meta && <div className="mt-1 text-body text-prose">{meta}</div>}
        </div>
        {actions && <div className={`flex flex-wrap items-center gap-3 ${fillActions ? 'max-md:w-full max-md:gap-2' : ''}`}>{actions}</div>}
      </div>
    </header>
  );
}
