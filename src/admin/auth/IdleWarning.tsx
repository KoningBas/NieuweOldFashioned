// Last call before the idle timer signs the session out. Built on <dialog> for
// the same reason ConfirmDialog is: focus trapping and Escape come free.

import { useEffect, useRef } from 'react';
import { formatCountdown } from './lockout';

interface Props {
  msLeft: number;
  onStay: () => void;
  onSignOut: () => void;
}

export function IdleWarning({ msLeft, onStay, onSignOut }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="idle-warning-title"
      onCancel={(e) => { e.preventDefault(); onStay(); }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-line-strong bg-surface-elevated p-6 text-white shadow-pop backdrop:bg-black/60"
    >
      <h2 id="idle-warning-title" className="text-lg font-semibold tracking-[-0.01em]">Nog even blijven?</h2>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">
        Je bent twee uur niet actief geweest. Over{' '}
        <span className="font-medium text-white">{formatCountdown(msLeft)}</span> word je uitgelogd.
      </p>

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button
          type="button"
          onClick={onSignOut}
          className="h-11 rounded-lg border border-line-strong px-5 text-[0.9375rem] text-white/85 transition-colors duration-200 hover:border-white/30 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
        >
          Nu uitloggen
        </button>
        <button
          type="button"
          autoFocus
          onClick={onStay}
          className="h-11 rounded-lg bg-gold px-5 text-[0.9375rem] font-medium text-surface transition-colors duration-200 hover:bg-gold-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
        >
          Ingelogd blijven
        </button>
      </div>
    </dialog>
  );
}
