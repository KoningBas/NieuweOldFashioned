// Writes whose answer can get lost. "No answer" does not mean "not stored", so a
// failed write is followed by a look at what is there. New rows get their id
// here, so trying again never makes a second one.

import { supabase } from '../../shared/lib/supabase';

type Row = Record<string, unknown>;
interface NewRow { id: string; [column: string]: unknown }

/** The look afterwards is an extra; it must not double the wait. */
const QUICK_MS = 5_000;
export const quickly = () => AbortSignal.timeout(QUICK_MS);

const STAMP = /^\d{4}-\d\d-\d\dT/;
function same(a: unknown, b: unknown): boolean {
  if ((a ?? null) === (b ?? null)) return true;
  // The database writes the same moment with another time zone.
  if (typeof a === 'string' && typeof b === 'string' && STAMP.test(a) && STAMP.test(b)) return Date.parse(a) === Date.parse(b);
  return false;
}
const holds = (row: Row, values: object) => Object.entries(values).every(([k, v]) => v === undefined || same(row[k], v));

/** Undefined when nobody answers. */
async function readBack(table: string, id: string): Promise<Row | null | undefined> {
  const { data, error } = await supabase.from(table).select('*').eq('id', id).abortSignal(quickly()).retry(false).maybeSingle();
  return error ? undefined : data;
}

/** False as well when nobody answers. */
export async function isStored(table: string, id: string, values: object): Promise<boolean> {
  const row = await readBack(table, id);
  return Boolean(row && holds(row, values));
}

/** "unknown": it failed, and what is stored cannot be seen either. */
export type Outcome = 'stored' | 'failed' | 'unknown';

export async function updateOnce(table: string, id: string, values: object): Promise<Outcome> {
  const { error } = await supabase.from(table).update(values).eq('id', id);
  if (!error) return 'stored';
  const row = await readBack(table, id);
  if (row && holds(row, values)) return 'stored';
  console.error(`Failed to update ${table}`, error);
  return row === undefined ? 'unknown' : 'failed';
}

/** Also gives the row as it was, when the answer came through. */
export async function removeOnce(table: string, id: string): Promise<{ gone: boolean; row: Row | null }> {
  const { data, error } = await supabase.from(table).delete().eq('id', id).select().maybeSingle();
  if (!error) return { gone: true, row: data };
  if (await readBack(table, id) === null) return { gone: true, row: null };
  console.error(`Failed to delete from ${table}`, error);
  return { gone: false, row: null };
}

/** Throws the database's own error when the row is not there. */
export async function insertOnce<T extends object>(table: string, row: NewRow): Promise<T> {
  const { data, error } = await supabase.from(table).insert(row).select().single();
  if (!error) return data as T;
  const stored = await readBack(table, row.id);
  if (!stored) throw error;
  // From an earlier try, and changed on the screen since.
  if (!holds(stored, row) && await updateOnce(table, row.id, row) !== 'stored') throw error;
  return { ...stored, ...row } as T;
}

/** All of them or none. */
export async function insertAllOnce<T extends { id: string }>(table: string, rows: NewRow[]): Promise<T[]> {
  if (rows.length === 0) return [];
  const { data, error } = await supabase.from(table).insert(rows).select();
  if (!error) return (data ?? []) as T[];
  const { data: stored } = await supabase.from(table).select('*').in('id', rows.map((r) => r.id)).abortSignal(quickly()).retry(false);
  if (stored?.length !== rows.length) throw error;
  return stored as T[];
}
