import { useCallback, useEffect, useRef, useState } from 'react';

export type Resource<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

/** A request can hang without ever failing; after this long the visitor gets a way out. */
const PATIENCE_MS = 15_000;

export function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${PATIENCE_MS} ms`)), PATIENCE_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Loads once on mount. `retry` starts over, `replace` puts newer data in place
 * without going back to loading. `load` has to be a stable function.
 */
export function useResource<T>(load: () => Promise<T>) {
  const [resource, setResource] = useState<Resource<T>>({ status: 'loading' });
  // The latest request; the answer to an older one no longer counts.
  const latest = useRef<object>(undefined);

  const start = useCallback(() => {
    const request = {};
    latest.current = request;
    withTimeout(load()).then(
      (data) => {
        if (latest.current === request) setResource({ status: 'ready', data });
      },
      (err) => {
        if (latest.current !== request) return;
        console.error('Loading failed', err);
        setResource({ status: 'error' });
      },
    );
  }, [load]);

  useEffect(() => {
    start();
    return () => {
      latest.current = undefined;
    };
  }, [start]);

  const retry = useCallback(() => {
    setResource({ status: 'loading' });
    start();
  }, [start]);

  const replace = useCallback((data: T) => setResource({ status: 'ready', data }), []);

  return { resource, retry, replace };
}
