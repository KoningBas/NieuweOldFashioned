import { useEffect, useId } from 'react';
import { setUnsavedWork } from './unsavedWork';

/** For a form that saves on command: while it holds changes, a closing tab asks
 *  first and the app does not reload itself. */
export function useUnsavedForm(dirty: boolean) {
  const holder = useId();
  useEffect(() => {
    if (!dirty) return;
    setUnsavedWork(true, holder);
    return () => setUnsavedWork(false, holder);
  }, [dirty, holder]);
}
