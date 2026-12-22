import { beforeEach, expect, it, vi } from 'vitest';
import { createTestDb } from './testDb';

const db = createTestDb();
vi.mock('../../shared/lib/supabase', () => ({ supabase: db.client }));
const { insertAllOnce, insertOnce, removeOnce, updateOnce } = await import('./write');

beforeEach(() => db.reset({ quotes: [{ id: 'q', status: 'draft', sent_at: null }] }));

it('counts a row that did arrive as added', async () => {
  db.fail('quote_lines:insert', 'lose');
  expect(await insertOnce('quote_lines', { id: 'a', description: 'IJs' })).toMatchObject({ id: 'a', description: 'IJs' });
  expect(db.rows('quote_lines')).toHaveLength(1);
});

it('adds nothing twice, and stores what was typed since the first try', async () => {
  db.fail('*', 'lose', 1);
  db.fail('*', 'refuse', 1);
  await expect(insertOnce('quote_activity', { id: 'a', body: 'Gebeld' })).rejects.toBeTruthy();
  expect(await insertOnce('quote_activity', { id: 'a', body: 'Gebeld, belt terug' })).toMatchObject({ body: 'Gebeld, belt terug' });
  expect(db.rows('quote_activity')).toEqual([{ id: 'a', body: 'Gebeld, belt terug' }]);
});

it('adds a set in whole or not', async () => {
  const lines = [{ id: 'a' }, { id: 'b' }];
  db.fail('quote_lines:insert', 'lose', 1);
  expect(await insertAllOnce('quote_lines', lines)).toHaveLength(2);
  expect(await insertAllOnce('quote_lines', lines)).toHaveLength(2);
  await expect(insertAllOnce('quote_lines', [...lines, { id: 'c' }])).rejects.toBeTruthy();
  expect(db.rows('quote_lines')).toHaveLength(2);
});

it('tells an update that arrived from one that did not, and from not knowing', async () => {
  const at = '2026-12-22T10:00:00.000Z';
  db.fail('quotes:update', 'lose', 1);
  expect(await updateOnce('quotes', 'q', { status: 'sent', sent_at: at })).toBe('stored');
  Object.assign(db.rows('quotes')[0], { sent_at: '2026-12-22T10:00:00+00:00' });
  db.fail('quotes:update', 'refuse', 1);
  expect(await updateOnce('quotes', 'q', { status: 'sent', sent_at: at })).toBe('stored');
  db.fail('quotes:update', 'refuse', 1);
  expect(await updateOnce('quotes', 'q', { status: 'accepted' })).toBe('failed');
  db.fail('*');
  expect(await updateOnce('quotes', 'q', { status: 'accepted' })).toBe('unknown');
});

it('knows whether a row is gone', async () => {
  db.fail('quotes:delete', 'refuse', 1);
  expect(await removeOnce('quotes', 'q')).toMatchObject({ gone: false });
  db.fail('quotes:delete', 'lose', 1);
  expect(await removeOnce('quotes', 'q')).toMatchObject({ gone: true });
});
