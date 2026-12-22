// Says whether your work is safe, and only when there is something to say:
// while a change waits, while it is written, when that fails, and for a moment
// after it worked. Needs a SaveStatusProvider around the screen.

import { useEffect, useRef } from 'react';
import { IconAlert, IconCheck } from '../components/icons';
import { usePageSaveState } from '../lib/saveState';
import { setUnsavedWork } from '../lib/unsavedWork';
import { Floating } from './FloatHost';
import { Spinner } from './Spinner';

const SPOKEN = { idle: '', dirty: '', saving: 'Bezig met opslaan', saved: 'Opgeslagen', error: '' } as const;

export function SaveIndicator() {
  const { status, error, unsaved, saveNow } = usePageSaveState();
  // A write that failed is still only on this screen.
  const atRisk = unsaved || status === 'error';
  const cameFrom = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!atRisk) return;
    setUnsavedWork(true);
    // The browser's own question is the only thing that can hold a closing tab.
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); }
    window.addEventListener('beforeunload', warn);
    return () => {
      setUnsavedWork(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [atRisk]);

  return (
    <Floating>
      <p role="status" className="sr-only">{SPOKEN[status]}</p>
      <p role="alert" className="sr-only">{status === 'error' ? error || 'Opslaan mislukt' : ''}</p>
      {status !== 'idle' && (
        <div
          onFocus={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) cameFrom.current = e.relatedTarget as HTMLElement;
          }}
          className={`order-2 flex min-h-12 max-w-md items-center gap-2 rounded-field border bg-surface-raised pl-4 text-body text-ink shadow-pop ${
            status === 'error' ? 'border-danger pr-1' : `border-line ${status === 'dirty' ? 'pr-1' : 'pr-4'}`
          }`}
        >
          {status === 'saving' && <Spinner size={18} />}
          {status === 'saved' && <IconCheck size={18} className="shrink-0 text-ok" />}
          {status === 'error' && <IconAlert size={18} className="shrink-0 text-danger" />}
          <span aria-hidden="true" className="min-w-0 break-words py-2">
            {status === 'dirty' ? 'Nog niet opgeslagen'
              : status === 'saving' ? 'Opslaan…'
              : status === 'saved' ? 'Opgeslagen'
              : error || 'Opslaan mislukt'}
          </span>
          {(status === 'dirty' || status === 'error') && (
            <button
              type="button"
              onClick={(e) => {
                void saveNow();
                // The button leaves while saving, so a keyboard goes back to
                // where it was. A tap does not: that would reopen the keyboard.
                if (e.detail === 0) cameFrom.current?.focus({ preventScroll: true });
              }}
              className="min-h-11 shrink-0 rounded-field px-3 font-medium text-gold-light transition-colors duration-fast hover:bg-line"
            >
              {status === 'error' ? 'Opnieuw proberen' : 'Nu opslaan'}
            </button>
          )}
        </div>
      )}
    </Floating>
  );
}
