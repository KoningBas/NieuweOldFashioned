import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb } from './testDb';

const db = createTestDb();
vi.mock('../../shared/lib/supabase', () => ({ supabase: db.client }));
const { attemptFor, newestQuote, storeQuote } = await import('./storeQuote');
const { NotADraft } = await import('./draftQuote');

const QUOTE = { request_id: 'r', quote_number: 'OF-1', version: 1, valid_until: '2027-01-01', total_incl: 30 };
const LINES = [
  { description: 'IJs', quantity: 1, unit: 'st', unit_price_incl: 10, vat_rate: 21, sort_order: 0 },
  { description: 'Glas', quantity: 2, unit: 'st', unit_price_incl: 10, vat_rate: 21, sort_order: 1 },
];
let request = 0;
let make: () => ReturnType<typeof storeQuote>;

beforeEach(() => {
  db.reset({ quotes: [], quote_lines: [] });
  request += 1;
  const name = `r${request}`;
  make = () => storeQuote(attemptFor(name, 1), { ...QUOTE, request_id: name }, LINES);
});
const newest = () => newestQuote(`r${request}`);
const stored = () => [db.rows('quotes').length, db.rows('quote_lines').length];

describe('storeQuote', () => {
  it.each(['quotes:insert', 'quote_lines:insert'])('is simply done when only the answer to %s got lost', async (step) => {
    db.fail(step, 'lose', 1);
    expect((await make()).lines).toHaveLength(2);
    expect(stored()).toEqual([1, 2]);
  });

  it.each(['quotes:insert', 'quote_lines:insert'])('makes one quote when it is tried again after %s got lost with the connection', async (step) => {
    // The write lands, and from then on nothing answers.
    db.fail(step, 'lose', 1);
    db.fail('quotes:select');
    db.fail('quote_lines:select');
    db.fail('quotes:delete');
    await expect(make()).rejects.toBeTruthy();
    db.heal();
    await make();
    expect(stored()).toEqual([1, 2]);
  });

  it('leaves no quote without its lines', async () => {
    db.fail('quote_lines:insert');
    await expect(make()).rejects.toBeTruthy();
    expect(stored()).toEqual([0, 0]);
  });

  it('does not show a quote whose lines never came, so it can be finished', async () => {
    db.fail('quote_lines:insert');
    db.fail('quotes:delete');
    await expect(make()).rejects.toBeTruthy();
    expect((await newest()).quote).toBeNull();
    db.heal();
    await make();
    expect((await newest()).lines).toHaveLength(2);
    expect(stored()).toEqual([1, 2]);
  });

  it('does not finish or remove a quote that was sent meanwhile', async () => {
    db.fail('quote_lines:insert');
    db.fail('quotes:delete');
    await expect(make()).rejects.toBeTruthy();
    db.heal();
    Object.assign(db.rows('quotes')[0], { status: 'sent', total_incl: 99 });
    await expect(make()).rejects.toBeInstanceOf(NotADraft);
    expect(stored()).toEqual([1, 0]);
    expect(db.rows('quotes')[0].total_incl).toBe(99);
  });
});
