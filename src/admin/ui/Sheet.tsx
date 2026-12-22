// A short task on top of the current screen: rises from the bottom on a phone,
// slides in from the right from 768.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { IconX } from '../components/icons';
import { IconButton } from './IconButton';
import { useModalDialog } from './useModalDialog';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Called before closing by button, Escape or backdrop. Return false to stay
   *  open, for example to ask about unsaved work first. */
  onRequestClose?: () => boolean;
  children: ReactNode;
  /** Stays in view below the scrolling content. Submit a form from here with
   *  <Button type="submit" form={formId}>. */
  footer?: ReactNode;
  size?: 'md' | 'lg';
  /** Fixed height on a phone, for content that grows and shrinks as you work. */
  tall?: boolean;
}

/** Matches --duration-base: the content stays until the panel is out of view. */
const CLOSE_MS = 200;

export function Sheet({ open, title, onClose, onRequestClose, children, footer, size = 'md', tall = false }: Props) {
  const titleId = useId();

  function requestClose() {
    if (!onRequestClose || onRequestClose()) onClose();
  }
  const ref = useModalDialog(open, requestClose);

  const [closing, setClosing] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    setClosing(!open);
  }
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => setClosing(false), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing]);
  // The owner often clears its selection on close; keep showing what was there.
  const shown = useRef({ title, children, footer });
  if (open) shown.current = { title, children, footer };

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="modal items-end md:items-stretch md:justify-end">
      {(open || closing) && (
        <div
          className={`modal-panel modal-panel-sheet flex max-h-[90dvh] ${tall ? 'h-[90dvh] md:h-auto' : ''} w-full flex-col rounded-t-card bg-surface-elevated shadow-pop md:max-h-none md:rounded-none md:border-l md:border-line ${
            size === 'lg' ? 'md:max-w-2xl' : 'md:max-w-md'
          }`}
        >
          <div className="flex items-start justify-between gap-3 py-2 pl-4 pr-2 md:pl-6 md:pr-4 md:pt-4">
            <h2 id={titleId} tabIndex={-1} className="min-w-0 break-words py-2 text-title outline-none">{shown.current.title}</h2>
            <IconButton label="Sluiten" icon={IconX} onClick={requestClose} />
          </div>
          <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 md:px-6 ${shown.current.footer ? 'pb-4' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'}`}>
            {shown.current.children}
          </div>
          {shown.current.footer && (
            <div className="flex flex-wrap justify-end gap-3 border-t border-line px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 md:px-6">
              {shown.current.footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
