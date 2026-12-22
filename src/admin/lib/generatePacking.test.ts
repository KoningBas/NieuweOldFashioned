import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb } from './testDb';

const db = createTestDb();
vi.mock('../../shared/lib/supabase', () => ({ supabase: db.client }));

const { generatePackingList } = await import('./generatePacking');
const REQUEST = { id: 'r', package_id: 'p', guest_count: 10, cocktail_count: 20 };
const LIST = { id: 'list', request_id: 'r', notes: null, generated_at: '2026-01-01T00:00:00Z', created_at: '' };
const TEMPLATES = [{ packing_template_items: [{ name: 'Shakers', category: 'barmateriaal', perishability: 'houdbaar', unit: 'st', scale_basis: 'fixed', scale_factor: 2, sort_order: 1 }] }];

const none = () => db.reset({ packing_templates: TEMPLATES });
const withList = () => db.reset({
  packing_templates: TEMPLATES,
  packing_lists: [LIST],
  packing_list_items: [{ id: 'old-1', list_id: 'list', is_checked: true, sort_order: 0 }, { id: 'old-2', list_id: 'list', sort_order: 1 }],
});
const writes = () => db.calls.filter((c) => c.startsWith('packing_list') && !c.endsWith('select'));
const items = () => db.rows('packing_list_items').map((i) => (String(i.id).startsWith('old') ? i.id : i.name));

describe('making the list again', () => {
  beforeEach(withList);

  it('writes the new lines before it removes the old ones', async () => {
    const result = await generatePackingList(REQUEST, LIST);
    expect(writes()).toEqual(['packing_list_items:insert', 'packing_list_items:delete', 'packing_lists:update']);
    expect(items()).toEqual(['Shakers']);
    expect(result).toMatchObject({ stamped: true, items: [{ name: 'Shakers' }] });
  });

  it('touches nothing when reading fails', async () => {
    for (const read of ['request_cocktails:select', 'packing_templates:select', 'packing_list_items:select', 'packing_lists:select']) {
      withList();
      db.fail(read);
      await expect(generatePackingList(REQUEST, LIST)).rejects.toMatchObject({ left: 'old' });
      expect(writes()).toEqual([]);
    }
  });

  it.each(['packing_list_items:insert', 'packing_list_items:delete'])('keeps the old lines when %s is refused', async (step) => {
    db.fail(step, 'refuse', 1);
    await expect(generatePackingList(REQUEST, LIST)).rejects.toMatchObject({ left: 'old' });
    expect(items()).toEqual(['old-1', 'old-2']);
  });

  it.each(['packing_list_items:insert', 'packing_list_items:delete', 'packing_lists:update'])('is simply done when only the answer to %s got lost', async (step) => {
    db.fail(step, 'lose', 1);
    expect(await generatePackingList(REQUEST, LIST)).toMatchObject({ stamped: true });
    expect(items()).toEqual(['Shakers']);
  });

  it('says so when old and new lines are both there, and the next try sorts it out', async () => {
    db.fail('packing_list_items:delete');
    await expect(generatePackingList(REQUEST, LIST)).rejects.toMatchObject({ left: 'both' });
    expect(items()).toEqual(['old-1', 'old-2', 'Shakers']);
    db.heal();
    await generatePackingList(REQUEST, LIST);
    expect(items()).toEqual(['Shakers']);
  });

  it('never clears the list when nobody answers whether the old lines are gone', async () => {
    db.fail('packing_list_items:delete', 'lose', 1);
    // Reading worked at the start; it stops together with the delete.
    const select = db.client.from;
    db.client.from = (table: string) => {
      if (db.calls.includes('packing_list_items:delete')) db.fail('*');
      return select(table);
    };
    await expect(generatePackingList(REQUEST, LIST)).rejects.toMatchObject({ left: 'unknown' });
    db.client.from = select;
    expect(items()).toEqual(['Shakers']);
  });

  it('has made the list when only the time is not stored', async () => {
    db.fail('packing_lists:update');
    const result = await generatePackingList(REQUEST, LIST);
    expect(result).toMatchObject({ stamped: false, list: { generated_at: LIST.generated_at } });
    expect(items()).toEqual(['Shakers']);
  });
});

describe('the first list', () => {
  beforeEach(none);

  it('leaves no empty list behind when it fails halfway', async () => {
    db.fail('packing_list_items:insert');
    await expect(generatePackingList(REQUEST, null)).rejects.toThrow();
    expect(db.rows('packing_lists')).toEqual([]);
  });

  it('fills the list an earlier try left behind', async () => {
    db.fail('packing_lists:insert', 'lose', 1);
    db.fail('packing_lists:delete');
    db.fail('packing_list_items:insert', 'refuse', 1);
    await expect(generatePackingList(REQUEST, null)).rejects.toThrow();
    expect(db.rows('packing_lists')).toHaveLength(1);
    db.heal();
    await generatePackingList(REQUEST, null);
    expect(db.rows('packing_lists')).toHaveLength(1);
    expect(items()).toEqual(['Shakers']);
  });

  it('does not wipe a list that turns out to exist', async () => {
    withList();
    expect(await generatePackingList(REQUEST, null)).toMatchObject({ list: { id: 'list' }, items: [{ id: 'old-1' }, { id: 'old-2' }] });
    expect(writes()).toEqual([]);
  });
});
