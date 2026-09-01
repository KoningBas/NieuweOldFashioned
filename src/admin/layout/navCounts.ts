// Sidebar badge counts: things that want action, not totals.
// Cached briefly at module level so desktop sidebar and mobile nav share one
// fetch per navigation instead of counting twice.

import { supabase } from '../../shared/lib/supabase';

export interface NavCounts {
  newRequests: number;
}

let cache: { at: number; value: NavCounts } | null = null;
let inflight: Promise<NavCounts> | null = null;
const TTL_MS = 30_000;

export async function fetchNavCounts(): Promise<NavCounts> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  if (inflight) return inflight;

  inflight = (async () => {
    const newRes = await supabase
      .from('quote_requests').select('id', { count: 'exact', head: true }).eq('status', 'new');
    const value: NavCounts = { newRequests: newRes.count ?? 0 };
    cache = { at: Date.now(), value };
    inflight = null;
    return value;
  })();

  return inflight;
}

/** Call after a mutation that changes what the badges count. */
export function invalidateNavCounts() {
  cache = null;
}
