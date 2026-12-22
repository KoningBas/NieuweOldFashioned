import { createClient } from '@supabase/supabase-js';
import { createDemoFetch, demoStorage } from '../../demo/server';

// The example version: supabase-js as it is, with answers from memory. The
// address leads nowhere, and the settings of the real project are not read.
const SESSION_KEY = 'sb-voorbeeld-auth-token';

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

export const supabase = createClient('https://voorbeeld.invalid', 'voorbeeld', {
  global: { fetch: withLimit(createDemoFetch()) },
  auth: { storageKey: SESSION_KEY, storage: demoStorage(SESSION_KEY), autoRefreshToken: false, detectSessionInUrl: false },
});
