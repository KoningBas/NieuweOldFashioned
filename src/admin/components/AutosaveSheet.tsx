// A sheet around an editor that saves by itself. Closing waits for the last
// change to be stored; when that fails you decide what happens to it.

import { useEffect, useState, type ReactNode } from 'react';
import { usePageSaveState } from '../lib/saveState';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Sheet } from '../ui/Sheet';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function AutosaveSheet({ open, title, onClose, children }: Props) {
  const { status, unsaved, saveNow } = usePageSaveState();
  const [closing, setClosing] = useState(false);
  const [asking, setAsking] = useState(false);

  function mayClose() {
    if (status === 'error') setAsking(true);
    else if (unsaved) {
      setClosing(true);
      void saveNow();
    } else return true;
    return false;
  }

  useEffect(() => {
    if (!closing) return;
    if (status === 'error') setClosing(false);
    else if (!unsaved) {
      setClosing(false);
      onClose();
    }
  }, [closing, status, unsaved, onClose]);

  return (
    <>
      <Sheet
        open={open}
        title={title}
        size="lg"
        tall
        onClose={onClose}
        onRequestClose={mayClose}
        footer={<Button variant="primary" busy={closing} onClick={() => { if (mayClose()) onClose(); }}>Klaar</Button>}
      >
        {children}
      </Sheet>
      <ConfirmDialog
        open={asking}
        title="Sluiten zonder opslaan?"
        confirmLabel="Sluiten"
        cancelLabel="Verder bewerken"
        onConfirm={() => { setAsking(false); onClose(); }}
        onCancel={() => setAsking(false)}
      >
        Je laatste wijziging is niet opgeslagen. Sluit je nu, dan kan die verloren gaan.
      </ConfirmDialog>
    </>
  );
}
