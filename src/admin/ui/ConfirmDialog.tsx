// For what cannot be undone. Anything that can gets a toast with "Ongedaan
// maken" instead.

import { useId, type ReactNode } from 'react';
import { Button } from './Button';
import { useModalDialog } from './useModalDialog';

interface Props {
  open: boolean;
  /** The question, naming the thing: "Pakket Basis verwijderen?" */
  title: string;
  children: ReactNode;
  /** Leave it and `onConfirm` out when there is only something to read. */
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel: () => void;
  busy?: boolean;
  tone?: 'danger' | 'neutral';
}

export function ConfirmDialog({
  open, title, children, confirmLabel, cancelLabel = 'Annuleren', onConfirm, onCancel, busy = false, tone = 'danger',
}: Props) {
  const id = useId();
  const ref = useModalDialog(open, () => { if (!busy) onCancel(); });

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      className="modal items-center justify-center p-4"
    >
      <div className="modal-panel max-h-full w-full max-w-md overflow-y-auto rounded-card bg-surface-elevated p-6 shadow-pop">
        <h2 id={`${id}-title`} tabIndex={-1} className="break-words text-title outline-none">{title}</h2>
        <div id={`${id}-text`} className="mt-2 text-body text-prose">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button data-autofocus onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
          {confirmLabel && (
            <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} busy={busy}>{confirmLabel}</Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
