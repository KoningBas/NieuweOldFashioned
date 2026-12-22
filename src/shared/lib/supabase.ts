import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
}

/** A request can hang without ever failing. Longer than the site's own patience
 *  in useResource, so that one still speaks first. */
const LIMIT_MS = 20_000;

/** Data only. Signing in keeps its own pace, and so does the question whether
 *  someone is an admin: no answer there would take the screen away. */
const isData = (address: string) => address.includes('/rest/v1/') && !address.includes('/rest/v1/admin_users');

export function withLimit(send: typeof fetch): typeof fetch {
  return async (input, init) => {
    const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!isData(address)) return send(input, init);

    // Not AbortSignal.timeout: supabase-js repeats a read after that error.
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), LIMIT_MS);
    if (init?.signal?.aborted) stop.abort();
    init?.signal?.addEventListener('abort', () => stop.abort(), { once: true });
    try {
      // The timer runs on after this: the body can hang too, and stopping a
      // request that is done does nothing.
      return await send(input, { ...init, signal: stop.signal });
    } catch (cause) {
      clearTimeout(timer);
      throw cause;
    }
  };
}

export const supabase = createClient(url, anonKey, {
  global: { fetch: withLimit((input, init) => fetch(input, init)) },
});
