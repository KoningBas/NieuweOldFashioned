// Shared behaviour of Sheet and ConfirmDialog. The browser traps focus, closes
// on Escape and gives focus back to the opener; this adds the backdrop click, a
// chance to refuse closing, and the stack that toasts follow.

import { useEffect, useRef } from 'react';
import { dialogsFrom, popDialog, pushDialog } from './dialogStack';

/** `requestClose` may leave the dialog open; `open` decides. */
export function useModalDialog(open: boolean, requestClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const latest = useRef({ open, requestClose });
  latest.current = { open, requestClose };

  useEffect(() => {
    const el = ref.current;
    if (!el || !open) return;
    el.showModal();
    pushDialog(el);
    // Without this the close button gets focus and is the first thing read out.
    (el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('h2'))
      ?.focus({ preventScroll: true });
    return () => {
      popDialog(el);
      if (el.open) el.close();
    };
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let pressedBackdrop = false;

    // Escape is handled here and not left to the browser: Chrome closes a dialog
    // without asking on a second Escape, and sometimes two dialogs with one.
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const open = dialogsFrom(el!);
      if (open.length !== 1) return;
      e.preventDefault();
      latest.current.requestClose();
    }
    function onCancel(e: Event) {
      if (e.target !== el) return;
      e.preventDefault();
      latest.current.requestClose();
    }
    // The same shortcut taken by the back gesture on Android.
    function onClose(e: Event) {
      if (e.target !== el || el!.open || !latest.current.open) return;
      // Back first, then ask, with everything in its old order: the question
      // has to stay on top of this dialog.
      for (const dialog of dialogsFrom(el!)) {
        if (dialog.open) dialog.close();
        dialog.showModal();
      }
      latest.current.requestClose();
    }
    // Both ends of the click count, so selecting text and letting go beside the
    // panel does not close it.
    function onPointerDown(e: PointerEvent) { pressedBackdrop = e.target === el; }
    function onClick(e: MouseEvent) {
      if (pressedBackdrop && e.target === el) latest.current.requestClose();
      pressedBackdrop = false;
    }

    document.addEventListener('keydown', onKeyDown);
    el.addEventListener('cancel', onCancel);
    el.addEventListener('close', onClose);
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('close', onClose);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('click', onClick);
    };
  }, []);

  return ref;
}
