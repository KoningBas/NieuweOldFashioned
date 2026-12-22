// Loading data for a screen: one state for busy, failed and done, so a failed
// load can never look like an empty list.
//
//   const { data, error, loading, reload } = useLoad(async () =>
//     unwrap(await supabase.from('quotes').select('*')) ?? [], []);
//   if (error && !data) return <ErrorState onRetry={reload} busy={loading} />;
//   if (!data) return <SkeletonList />;

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore, type DependencyList } from 'react';

export interface LoadState<T> {
  /** The last good answer. A failed or running reload leaves it in place. */
  data: T | null;
  error: Error | null;
  loading: boolean;
}

/** Supabase does not throw; it returns the error. This turns it into one. */
export function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw toError(result.error);
  return result.data;
}

function toError(cause: unknown): Error {
  if (cause instanceof Error) return cause;
  const message = (cause as { message?: unknown } | null)?.message;
  return Object.assign(new Error(typeof message === 'string' ? message : String(cause)), { cause });
}

export type SetData<T> = (next: T | ((current: T) => T)) => void;

export function createLoader<T>() {
  let state: LoadState<T> = { data: null, error: null, loading: true };
  let latest = 0;
  const listeners = new Set<() => void>();

  function set(next: Partial<LoadState<T>>) {
    state = { ...state, ...next };
    listeners.forEach((run) => run());
  }

  return {
    get: () => state,
    subscribe(run: () => void) {
      listeners.add(run);
      return () => { listeners.delete(run); };
    },
    /** Starts a load. Only the answer to the newest one counts. */
    async run(load: () => Promise<T>, { reset = false } = {}): Promise<void> {
      latest += 1;
      const mine = latest;
      set(reset ? { data: null, error: null, loading: true } : { loading: true });
      try {
        const data = await load();
        if (mine === latest) set({ data, error: null, loading: false });
      } catch (cause) {
        if (mine === latest) set({ error: toError(cause), loading: false });
      }
    },
    /** A change made on this screen. An answer still on its way is older than
     *  the change, so it is dropped. */
    setData(next: T | ((current: T) => T)) {
      if (typeof next === 'function') {
        if (state.data === null) return;
        next = (next as (current: T) => T)(state.data);
      }
      latest += 1;
      set({ data: next, error: null, loading: false });
    },
    cancel() { latest += 1; },
  };
}

export interface Load<T> extends LoadState<T> {
  setData: SetData<T>;
  reload: () => Promise<void>;
}

/** New `deps` start over with an empty state; `reload` keeps what is shown. */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList): Load<T> {
  const loader = useMemo(() => createLoader<T>(), []);
  const state = useSyncExternalStore(loader.subscribe, loader.get);
  const latestLoad = useRef(load);
  latestLoad.current = load;

  const start = useCallback((reset: boolean) => loader.run(() => {
    // supabase-js retries for seconds before it gives up; offline that is known
    // to be useless.
    if (!navigator.onLine) throw new Error('offline');
    return latestLoad.current();
  }, { reset }), [loader]);

  useEffect(() => {
    void start(true);
    return () => loader.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller owns the list
  }, deps);

  const failed = state.error !== null;
  useEffect(() => {
    if (!failed) return;
    const retry = () => { void start(false); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [failed, start]);

  const reload = useCallback(() => start(false), [start]);
  return { ...state, setData: loader.setData, reload };
}
