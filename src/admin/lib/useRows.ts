// The rows of a recipe or a packing template: edited in place, each written back
// on its own shortly after the last change. Deleting is immediate; "Ongedaan
// maken" puts the row back under its own id.

import { useRef, useState } from 'react';
import { CATEGORY_LABELS, PERISHABILITY_LABELS } from '../../shared/lib/packing';
import { supabase } from '../../shared/lib/supabase';
import { useToast } from '../ui/Toast';
import { useRowSaver } from './saveState';
import type { SetData } from './useLoad';
import type { PackingCategory, Perishability } from '../../shared/types/db';

export interface EditableRow {
  id: string;
  name: string;
  sort_order: number;
}

/** "Glaswerk", or "Vers" and "Diepvries / ijs" when it needs keeping cool in a way
 *  the category does not say. */
export function kindOf({ category, perishability }: { category: PackingCategory; perishability: Perishability }): string[] {
  const kind = CATEGORY_LABELS[category];
  const keeping = PERISHABILITY_LABELS[perishability];
  return perishability === 'houdbaar' || keeping === kind ? [kind] : [kind, keeping];
}

interface Options<T extends EditableRow> {
  /** Unique within the page; see useRowSaver. */
  key: string;
  table: 'cocktail_ingredients' | 'packing_template_items';
  rows: T[];
  setRows: SetData<T[]>;
  /** What may be written back. A value of null means "not filled in correctly"
   *  and stays out of the database. */
  columns: readonly (keyof T & string)[];
}

export function useRows<T extends EditableRow>({ key, table, rows, setRows, columns }: Options<T>) {
  const toast = useToast();
  const [openId, setOpenId] = useState<string | null>(null);
  /** Just added: do not complain yet about what is still empty. */
  const [freshId, setFreshId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  /** Goes around the list and the add button, to find the next stop for focus. */
  const listRef = useRef<HTMLDivElement>(null);

  const latest = useRef(rows);
  latest.current = rows;

  const filled = (row: T) => Object.fromEntries(columns.filter((c) => row[c] !== null).map((c) => [c, row[c]]));

  const saver = useRowSaver({
    key,
    save: async (id) => {
      const row = latest.current.find((r) => r.id === id);
      if (!row) return null;
      const { error } = await supabase.from(table).update(filled(row)).eq('id', id);
      if (!error) return null;
      console.error(`Failed to save ${table}`, error);
      return 'Opslaan lukt niet. Je wijziging staat er nog.';
    },
  });

  function patch(id: string, values: Partial<T>) {
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...values } : r)));
    if (Object.values(values).some((v) => v !== null)) saver.touch(id);
  }

  const inOrder = (list: T[]) => [...list].sort((a, b) => a.sort_order - b.sort_order);

  /** `shown` overrides what the new row starts with on screen. */
  async function add(values: Record<string, unknown>, shown: Partial<T> = {}) {
    setAdding(true);
    const sort = rows.length ? Math.max(...rows.map((r) => r.sort_order)) + 1 : 0;
    const { data, error } = await supabase.from(table).insert({ ...values, sort_order: sort }).select().single();
    setAdding(false);
    if (error || !data) {
      console.error(`Failed to add to ${table}`, error);
      toast.error('Toevoegen lukt niet. Probeer het opnieuw.');
      return;
    }
    setRows((current) => [...current, { ...(data as T), ...shown }]);
    setFreshId(data.id);
    setOpenId(data.id);
  }

  async function remove(row: T) {
    const label = row.name || 'Regel';
    const index = rows.findIndex((r) => r.id === row.id);
    saver.forget(row.id);
    setRows((current) => current.filter((r) => r.id !== row.id));
    setOpenId(null);
    // The row held focus; go on to the one that took its place.
    requestAnimationFrame(() => {
      const stops = [...(listRef.current?.querySelectorAll<HTMLElement>('[aria-expanded]') ?? [])];
      (stops[Math.min(index, stops.length - 1)] ?? listRef.current?.querySelector('button'))?.focus({ preventScroll: true });
    });

    const { data: gone, error } = await supabase.from(table).delete().eq('id', row.id).select().maybeSingle();
    if (error || !gone) {
      console.error(`Failed to delete from ${table}`, error);
      setRows((current) => inOrder([...current, row]));
      // An edit that was still waiting has to go out after all.
      saver.touch(row.id);
      toast.error(`${label} verwijderen lukt niet. Probeer het opnieuw.`);
      return;
    }
    // What was stored, plus edits that had not gone out yet.
    const stored = { ...gone, ...filled(row) };
    toast.undo(`${label} verwijderd`, async () => {
      const { data, error: failed } = await supabase.from(table).insert(stored).select().single();
      if (failed || !data) {
        console.error(`Failed to restore in ${table}`, failed);
        toast.error(`${label} terugzetten lukt niet. Voeg de regel opnieuw toe.`);
        return;
      }
      setRows((current) => inOrder([...current, data as T]));
    });
  }

  return {
    listRef, adding, patch, add, remove,
    isFresh: (id: string) => id === freshId,
    isOpen: (id: string) => id === openId,
    toggle: (id: string, open: boolean) => {
      setOpenId(open ? id : null);
      setFreshId(null);
    },
  };
}
