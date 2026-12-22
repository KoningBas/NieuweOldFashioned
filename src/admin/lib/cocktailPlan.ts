// The cocktail choice of a job: how many of each.

export type Plan = Record<string, number>;

/** The total over the given cocktails; the first ones take the remainder. */
export function spreadEvenly(total: number, ids: string[]): Plan {
  const each = Math.floor(total / ids.length);
  const remainder = total - each * ids.length;
  return Object.fromEntries(ids.map((id, i) => [id, each + (i < remainder ? 1 : 0)]));
}

/** What to write and what to remove, so the database goes from `stored` to
 *  `next` without ever being empty in between. */
export function planChanges(stored: Iterable<string>, next: Plan) {
  const write = Object.entries(next)
    .filter(([, planned_count]) => planned_count > 0)
    .map(([cocktail_id, planned_count]) => ({ cocktail_id, planned_count }));
  return { write, remove: [...stored].filter((id) => !(next[id] > 0)) };
}
