import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb } from './testDb';

const db = createTestDb();
vi.mock('../../shared/lib/supabase', () => ({ supabase: db.client }));
const { attemptFor, newestQuote, storeQuote, storeQuoteTotal } = await import('./storeQuote');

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
});

describe('storeQuoteTotal', () => {
  beforeEach(async () => { await make(); });

  it('adds up what is stored', async () => {
    db.rows('quote_lines')[0].quantity = 5;
    expect(await storeQuoteTotal(db.rows('quotes')[0].id as string)).toBeNull();
    expect(db.rows('quotes')[0].total_incl).toBe(70);
  });

  it('ends on the last state when lines change while it is busy', async () => {
    const id = db.rows('quotes')[0].id as string;
    const first = storeQuoteTotal(id);
    db.rows('quote_lines')[1].quantity = 0;
    await Promise.all([first, storeQuoteTotal(id)]);
    expect(db.rows('quotes')[0].total_incl).toBe(10);
  });

  it('reports a failure', async () => {
    db.fail('quotes:update');
    expect(await storeQuoteTotal(db.rows('quotes')[0].id as string)).toBeTruthy();
  });
});
