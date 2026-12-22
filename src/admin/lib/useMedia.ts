import { useCallback, useSyncExternalStore } from 'react';

/** For what CSS cannot do: showing another structure instead of another style. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback((run: () => void) => {
    const media = matchMedia(query);
    media.addEventListener('change', run);
    return () => media.removeEventListener('change', run);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}
