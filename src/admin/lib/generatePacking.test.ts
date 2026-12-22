import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny stand-in for supabase-js: records each call and answers from a table.
const calls: string[] = [];
let failing: string[] = [];
let rows: Record<string, unknown[]> = {};

function table(name: string) {
  let action = 'select';
  const answer = () => {
    calls.push(`${name}:${action}`);
    if (failing.includes(`${name}:${action}`)) return { data: null, error: { message: 'stuk' } };
    if (action === 'insert' && name === 'packing_list_items') return { data: [{ id: 'new-1', sort_order: 1 }], error: null };
    if (action === 'insert' && name === 'packing_lists') return { data: { id: 'list-new' }, error: null };
    return { data: rows[name] ?? [], error: null };
  };
  const chain: Record<string, unknown> = {
    then: (resolve: (v: unknown) => void) => resolve(answer()),
  };
  for (const method of ['eq', 'or', 'single', 'order']) chain[method] = () => chain;
  chain.in = (_column: string, ids: string[]) => { calls.push(`in ${ids.join(',')}`); return chain; };
  chain.select = () => chain;
  for (const method of ['insert', 'update', 'delete']) chain[method] = () => { action = method; return chain; };
  return chain;
}
vi.mock('../../shared/lib/supabase', () => ({ supabase: { from: table } }));

const { generatePackingList } = await import('./generatePacking');
const REQUEST = { id: 'r', package_id: 'p', guest_count: 10, cocktail_count: 20 };
const LIST = { id: 'list', request_id: 'r', notes: null, generated_at: '2026-01-01T00:00:00Z', created_at: '' };

beforeEach(() => {
  calls.length = 0;
  failing = [];
  rows = {
    packing_templates: [{ packing_template_items: [{ name: 'Shakers', category: 'barmateriaal', perishability: 'houdbaar', unit: 'st', scale_basis: 'fixed', scale_factor: 2, sort_order: 1 }] }],
    packing_list_items: [{ id: 'old-1' }, { id: 'old-2' }],
  };
});
const writes = () => calls.filter((c) => c.startsWith('packing_list') && !c.endsWith('select'));

describe('generatePackingList', () => {
  it('writes the new lines before it removes the old ones', async () => {
    const result = await generatePackingList(REQUEST, LIST);
    expect(writes()).toEqual(['packing_list_items:insert', 'packing_list_items:delete', 'packing_lists:update']);
    expect(calls).toContain('in old-1,old-2');
    expect(result.items.map((i) => i.id)).toEqual(['new-1']);
  });

  it('touches nothing when reading the template or the cocktails fails', async () => {
    for (const read of ['request_cocktails:select', 'packing_templates:select', 'packing_list_items:select']) {
      calls.length = 0;
      failing = [read];
      await expect(generatePackingList(REQUEST, LIST)).rejects.toThrow();
      expect(writes()).toEqual([]);
    }
  });

  it('keeps the old lines when the new ones cannot be written', async () => {
    failing = ['packing_list_items:insert'];
    await expect(generatePackingList(REQUEST, LIST)).rejects.toThrow();
    expect(writes()).toEqual(['packing_list_items:insert']);
  });

  it('takes the new lines back out when the old ones cannot be removed', async () => {
    failing = ['packing_list_items:delete'];
    await expect(generatePackingList(REQUEST, LIST)).rejects.toThrow();
    expect(calls).toContain('in new-1');
    expect(writes()).not.toContain('packing_lists:update');
  });

  it('leaves no empty list behind when a first list fails halfway', async () => {
    failing = ['packing_list_items:insert'];
    await expect(generatePackingList(REQUEST, null)).rejects.toThrow();
    expect(writes()).toEqual(['packing_lists:insert', 'packing_list_items:insert', 'packing_lists:delete']);
  });
});
