// A stand-in for supabase-js in tests: tables in memory, and two ways to fail.
// "refuse": nothing happens. "lose": it happens, but the answer never arrives.

import { vi } from 'vitest';

type Row = Record<string, unknown>;
type Failure = 'refuse' | 'lose';

export function createTestDb() {
  let tables: Record<string, Row[]> = {};
  /** "quotes:insert" fails this many more times. */
  let failures: { on: string; how: Failure; times: number }[] = [];
  const calls: string[] = [];
  /** What somebody else does just before a step reaches the database. */
  let meanwhile: { on: string; run: () => void }[] = [];
  const unique: Record<string, string[][]> = {
    quotes: [['quote_number', 'version']], packing_lists: [['request_id']],
  };

  function from(table: string) {
    let action = 'select';
    let values: Row[] = [];
    let one: 'single' | 'maybe' | null = null;
    let returning = false;
    let descending = false;
    let orderBy: string | null = null;
    let max = Infinity;
    const tests: ((row: Row) => boolean)[] = [];

    function apply(): { data: unknown; error: unknown } {
      const rows = (tables[table] ??= []);
      if (action === 'insert') {
        const keys = [['id'], ...(unique[table] ?? [])];
        const taken = values.some((v) => rows.some((r) => keys.some((k) => k.every((c) => r[c] === v[c]))));
        if (taken) return { data: null, error: { code: '23505', message: 'duplicate' } };
        const defaults = table === 'quotes' ? { status: 'draft' } : {};
        const added = values.map((v, i) => ({ id: `made-${rows.length + i}`, ...defaults, ...v }));
        rows.push(...added);
        return pick(added);
      }
      let hits = rows.filter((r) => tests.every((t) => t(r)));
      if (action === 'update') hits.forEach((r) => Object.assign(r, values[0]));
      if (action === 'delete') {
        tables[table] = rows.filter((r) => !hits.includes(r));
        const child = { quotes: ['quote_lines', 'quote_id'], packing_lists: ['packing_list_items', 'list_id'] }[table];
        if (child) tables[child[0]] = (tables[child[0]] ?? []).filter((r) => !hits.some((h) => h.id === r[child[1]]));
      }
      if (orderBy) hits = [...hits].sort((a, b) => (Number(a[orderBy!]) - Number(b[orderBy!])) * (descending ? -1 : 1));
      return pick(hits.slice(0, max));
    }
    function pick(rows: Row[]) {
      if (action !== 'select' && !returning) return { data: null, error: null };
      const copy = rows.map((r) => ({ ...r }));
      if (one === 'single' && copy.length !== 1) return { data: null, error: { message: 'no single row' } };
      return { data: one ? copy[0] ?? null : copy, error: null };
    }

    const chain: Row = {
      then: (resolve: (v: unknown) => void) => {
        calls.push(`${table}:${action}`);
        const other = meanwhile.find((m) => m.on === `${table}:${action}`);
        if (other) { meanwhile = meanwhile.filter((m) => m !== other); other.run(); }
        const failure = failures.find((f) => f.times > 0 && (f.on === `${table}:${action}` || f.on === '*'));
        if (!failure) { resolve(apply()); return; }
        failure.times -= 1;
        if (failure.how === 'lose') apply();
        resolve({ data: null, error: { code: '', message: 'AbortError: stopped' } });
      },
      eq: (c: string, v: unknown) => { tests.push((r) => r[c] === v); return chain; },
      neq: (c: string, v: unknown) => { tests.push((r) => r[c] !== v); return chain; },
      in: (c: string, v: unknown[]) => { tests.push((r) => v.includes(r[c])); return chain; },
      not: (c: string, _op: string, v: string) => { tests.push((r) => !v.slice(1, -1).split(',').includes(String(r[c]))); return chain; },
      order: (c: string, o?: { ascending?: boolean }) => { orderBy = c; descending = o?.ascending === false; return chain; },
      limit: (n: number) => { max = n; return chain; },
      single: () => { one = 'single'; return chain; },
      maybeSingle: () => { one = 'maybe'; return chain; },
      select: () => { returning = true; return chain; },
    };
    for (const method of ['or', 'abortSignal', 'retry']) chain[method] = () => chain;
    for (const method of ['insert', 'update', 'delete']) {
      chain[method] = (v?: Row | Row[]) => { action = method; values = v ? [v].flat() : []; return chain; };
    }
    return chain;
  }

  return {
    client: { from },
    calls,
    rows: (table: string) => tables[table] ?? [],
    fail: (on: string, how: Failure = 'refuse', times = Infinity) => { failures.push({ on, how, times }); },
    heal: () => { failures = []; },
    /** Once, the next time this step comes by. */
    before: (on: string, run: () => void) => { meanwhile.push({ on, run }); },
    reset(next: Record<string, Row[]> = {}) {
      tables = structuredClone(next);
      failures = [];
      meanwhile = [];
      calls.length = 0;
      vi.spyOn(console, 'error').mockImplementation(() => {});
    },
  };
}
