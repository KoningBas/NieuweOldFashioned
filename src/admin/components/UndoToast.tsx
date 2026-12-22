// TO BE REMOVED (T2): screens move to useToast().undo one task at a time.

import type { Undoable } from '../lib/undo';
import { Button } from '../ui/Button';
import { Floating } from '../ui/FloatHost';
import { IconButton } from '../ui/IconButton';
import { IconX } from './icons';

interface Props {
  pending: Undoable | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ pending, onUndo, onDismiss }: Props) {
  return (
    <Floating>
      <div role="status" className="order-1">
        {pending && (
          <div className="flex items-center gap-1 rounded-field border border-line bg-surface-raised py-0.5 pl-4 pr-1 text-body text-ink shadow-pop">
            {pending.label}
            <Button variant="quiet" className="ml-2" onClick={onUndo}>Ongedaan maken</Button>
            <IconButton label="Melding sluiten" icon={IconX} onClick={onDismiss} />
          </div>
        )}
      </div>
    </Floating>
  );
}
