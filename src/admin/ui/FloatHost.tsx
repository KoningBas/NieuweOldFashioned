// The one floating layer: toasts and the save indicator share it, so they stack
// instead of covering each other. It moves into the topmost open dialog.

import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTopDialog } from './dialogStack';

const Slot = createContext<HTMLElement | null>(null);

export function FloatHost({ children }: { children: ReactNode }) {
  const target = useTopDialog() ?? document.body;
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <Slot.Provider value={slot}>
      {children}
      {createPortal(<div ref={setSlot} className="float-host" />, target)}
    </Slot.Provider>
  );
}

export function Floating({ children }: { children: ReactNode }) {
  const slot = useContext(Slot);
  return slot && createPortal(children, slot);
}
