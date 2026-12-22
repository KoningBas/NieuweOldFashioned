// The count on "Aanvragen": requests nobody has looked at yet.

import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '../../shared/lib/supabase';

export interface NavCounts {
  newRequests: number;
}

const TTL_MS = 30_000;

let counts: NavCounts = { newRequests: 0 };
let fetchedAt = 0;
let inflight = false;
/** Goes up on every mutation; a count from before it is out of date. */
let generation = 0;
const listeners = new Set<() => void>();

async function refresh(): Promise<void> {
  if (inflight || Date.now() - fetchedAt < TTL_MS) return;
  inflight = true;
  const startedAt = generation;
  const { count, error } = await supabase
    .from('quote_requests').select('id', { count: 'exact', head: true }).eq('status', 'new');
  inflight = false;
  if (startedAt !== generation) return refresh();
  // On failure the last known number stays; a zero would be a claim.
  if (error || count === null) return;
  fetchedAt = Date.now();
  counts = { newRequests: count };
  listeners.forEach((run) => run());
}

/** Call after a mutation that changes what the badge counts. */
export function invalidateNavCounts() {
  generation += 1;
  fetchedAt = 0;
  void refresh();
}

/** `screen` is the current path: moving on is the moment to look again. */
export function useNavCounts(screen: string): NavCounts {
  useEffect(() => { void refresh(); }, [screen]);
  return useSyncExternalStore((run) => {
    listeners.add(run);
    return () => { listeners.delete(run); };
  }, () => counts);
}
