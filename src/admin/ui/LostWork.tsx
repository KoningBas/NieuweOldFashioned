// Work that could not be saved before its screen was left. Stays until it is
// saved or thrown away, apart from the toasts, so none of those covers it.

import { useState, useSyncExternalStore } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { IconAlert, IconX } from '../components/icons';
import { dropLost, getLost, retryLost, startSession, subscribeLost } from '../lib/heldWork';
import { Floating } from './FloatHost';
import { IconButton } from './IconButton';
import { Spinner } from './Spinner';
import { useToast } from './Toast';

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} en ${names[names.length - 1]}`);

export function LostWork() {
  const toast = useToast();
  const userId = useAuth().session?.user.id ?? '';
  // Before the first screen reads what is kept.
  useState(() => { startSession(userId); });
  const { what, busy } = useSyncExternalStore(subscribeLost, getLost);

  /** The buttons go with the message. */
  function refocus() {
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
    });
  }

  return (
    <Floating>
      <div role="alert" className="order-1">
        {what.length > 0 && (
          <div className="flex max-w-md flex-wrap items-center justify-end gap-x-1 rounded-field border border-danger bg-surface-raised py-0.5 pl-4 pr-1 text-body text-ink shadow-pop">
            <p className="flex min-w-48 flex-1 items-start gap-2 py-2">
              <IconAlert size={18} className="mt-0.5 shrink-0 text-danger" />
              <span className="min-w-0 break-words">Niet opgeslagen: {list(what)}.</span>
            </p>
            <span className="flex items-center">
              <button
                type="button"
                aria-disabled={busy || undefined}
                onClick={() => {
                  if (busy) return;
                  void retryLost().then((worked) => {
                    if (!worked) return;
                    toast.success('Alsnog opgeslagen');
                    refocus();
                  });
                }}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-field px-3 font-medium text-gold-light transition-colors duration-fast hover:bg-line"
              >
                {busy && <Spinner size={18} />}
                Opnieuw proberen{busy && <span className="sr-only">, bezig</span>}
              </button>
              <IconButton label="Wijziging weggooien" icon={IconX} onClick={() => { dropLost(); refocus(); }} className="hover:bg-line" />
            </span>
          </div>
        )}
      </div>
    </Floating>
  );
}
