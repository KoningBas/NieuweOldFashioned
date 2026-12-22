// Last call before the idle timer signs the session out.

import { useId } from 'react';
import { Button } from '../ui/Button';
import { useModalDialog } from '../ui/useModalDialog';

interface Props {
  msLeft: number;
  onStay: () => void;
  onSignOut: () => void;
}

/** Moments a screen reader says how long there is left; every second is noise. */
const SPOKEN_AT = [30, 10];

export function IdleWarning({ msLeft, onStay, onSignOut }: Props) {
  const id = useId();
  // Escape means staying: nobody presses it to be signed out.
  const ref = useModalDialog(true, onStay);

  const seconds = Math.ceil(msLeft / 1000);
  const spoken = SPOKEN_AT.filter((s) => seconds <= s).pop();

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      className="modal"
    >
      {/* Fills the window, so a click beside the panel does not count as an answer. */}
      <div className="flex h-full w-full items-center justify-center p-4">
        <div className="modal-panel max-h-full w-full max-w-md overflow-y-auto rounded-card bg-surface-elevated p-6 shadow-pop">
          <h2 id={`${id}-title`} tabIndex={-1} className="text-title outline-none">Ben je er nog?</h2>
          <p id={`${id}-text`} className="mt-2 text-body text-prose">
            Je hebt twee uur niets gedaan. Over{' '}
            <strong className="font-semibold text-ink">{seconds} {seconds === 1 ? 'seconde' : 'seconden'}</strong> log je automatisch uit.
          </p>
          <p role="status" className="sr-only">{spoken ? `Nog ${spoken} seconden` : ''}</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button onClick={onSignOut}>Nu uitloggen</Button>
            <Button variant="primary" data-autofocus onClick={onStay}>Ingelogd blijven</Button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
