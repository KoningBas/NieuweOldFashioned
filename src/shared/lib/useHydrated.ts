import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False in the HTML from the build and while React takes that HTML over, true
 * from then on. Anything that depends on today's date waits for it.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
