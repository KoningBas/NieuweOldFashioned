import type { ReactNode } from 'react';
import { IconX } from './icons';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Drawer({ open, title, onClose, children }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative h-full w-full max-w-md overflow-y-auto border-l border-line-strong bg-surface-elevated p-6 shadow-pop sm:p-8">
        <div className="mb-7 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Sluiten"
            className="-mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-white/[0.06] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
          >
            <IconX size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
