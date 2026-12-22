import { useEffect } from 'react';
import { setUnsavedWork } from './unsavedWork';

/** For a form that saves on command: while it holds changes, a closing tab asks
 *  first and the app does not reload itself. */
export function useUnsavedForm(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    setUnsavedWork(true);
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => {
      setUnsavedWork(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty]);
}
