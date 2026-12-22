import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Quote, QuoteLine } from '../../shared/types/db';
import { createTestDb } from './testDb';

const db = createTestDb();
vi.mock('../../shared/lib/supabase', () => ({ supabase: db.client }));
const {
  addLine, moveQuote, NotADraft, removeLine, sendQuote, sentAmount, storeQuoteTotal, updateLine,
} = await import('./draftQuote');

const line = (id: string, unit_price_incl: number): QuoteLine => ({
  id, quote_id: 'q', description: id, quantity: 1, unit: 'st', unit_price_incl, vat_rate: 21, sort_order: 0,
});
const EXTRA = line('extra', 50);
let quote: Quote;

let test = 0;
beforeEach(() => {
  test += 1;
  // Its own id per test: what was tried before is remembered per quote.
  const id = `q${test}`;
  db.reset({
    quotes: [{ id, status: 'draft', total_incl: 30, sent_at: null }],
    quote_lines: [line('ijs', 10), line('glas', 20)].map((l) => ({ ...l, quote_id: id })),
  });
  quote = { ...db.rows('quotes')[0] } as unknown as Quote;
});
const extra = () => ({ ...EXTRA, quote_id: quote.id });
const shown = () => structuredClone(db.rows('quote_lines')) as unknown as QuoteLine[];
const elsewhere = (status: string) => () => { db.rows('quotes')[0].status = status; };
const send = elsewhere('sent');
const now = () => ({
  status: db.rows('quotes')[0].status, total: db.rows('quotes')[0].total_incl,
  lines: Object.fromEntries(db.rows('quote_lines').map((l) => [l.id, l.unit_price_incl])),
});

/** Every way to change the lines or the total. */
const CHANGES: [string, string, () => Promise<unknown>][] = [
  ['editing a line', 'quote_lines:update', () => updateLine(quote.id, 'ijs', { unit_price_incl: 99 })],
  ['adding a line, or putting one back', 'quote_lines:insert', () => addLine(extra())],
  ['deleting a line', 'quote_lines:delete', () => removeLine(shown()[0])],
  ['storing the total', 'quotes:update', () => storeQuoteTotal(quote.id)],
];

describe.each(CHANGES)('%s', (_name, step, change) => {
  it.each(['sent', 'accepted', 'declined', 'expired'])('is refused once the quote is %s', async (status) => {
    db.rows('quote_lines')[1].unit_price_incl = 25;
    elsewhere(status)();
    const before = now();
    await expect(change()).rejects.toBeInstanceOf(NotADraft);
    expect(now()).toEqual(before);
    // The total has the condition inside the write itself.
    if (step !== 'quotes:update') expect(db.calls).not.toContain(step);
  });

  it('is taken back when the quote is sent between the check and the write', async () => {
    db.rows('quotes')[0].total_incl = 31;
    db.before(step, send);
    await expect(change()).rejects.toMatchObject({ left: false });
    expect(now()).toEqual({ status: 'sent', total: 31, lines: { ijs: 10, glas: 20 } });
  });
});

it('keeps the total equal to the lines', async () => {
  await updateLine(quote.id, 'ijs', { unit_price_incl: 15 });
  expect(now().total).toBe(35);
  await addLine(extra());
  expect(now().total).toBe(85);
  await removeLine(shown()[0]);
  expect(now().total).toBe(70);
});

it('ends on the last state when changes overlap', async () => {
  await Promise.all([
    updateLine(quote.id, 'ijs', { unit_price_incl: 1 }), updateLine(quote.id, 'glas', { unit_price_incl: 2 }),
  ]);
  expect(now().total).toBe(3);
});

it('leaves a change alone that went along with the sent quote', async () => {
  // The answer took so long that somebody saw the new price and sent it.
  db.before('quotes:update', () => { Object.assign(db.rows('quotes')[0], { status: 'sent', total_incl: 119 }); });
  await updateLine(quote.id, 'ijs', { unit_price_incl: 99 });
  expect(now()).toEqual({ status: 'sent', total: 119, lines: { ijs: 99, glas: 20 } });
});

it('says so when it cannot take the change back', async () => {
  db.before('quote_lines:insert', send);
  db.fail('quote_lines:delete');
  await expect(addLine(extra())).rejects.toMatchObject({ left: true });
});

it('fails an edit whose total was not stored, so it is tried again', async () => {
  db.fail('quotes:update', 'refuse', 1);
  await expect(updateLine(quote.id, 'ijs', { unit_price_incl: 15 })).rejects.toThrow('Offertetotaal');
  await updateLine(quote.id, 'ijs', { unit_price_incl: 15 });
  expect(now().total).toBe(35);
});

it('reports a line that is stored without its total', async () => {
  db.fail('quotes:update', 'refuse', 1);
  expect(await addLine(extra())).toEqual({ totalStored: false });
  expect(await removeLine(extra())).toEqual({ totalStored: true });
});

describe('sendQuote', () => {
  it('sends what is on the screen', async () => {
    expect(await sendQuote(quote, shown())).toMatchObject({ status: 'sent', total_incl: 30 });
    expect(now().status).toBe('sent');
  });

  it('does not send when any field differs from the screen', async () => {
    const lines = shown();
    db.rows('quote_lines')[0].description = 'elders gewijzigd';
    expect(await sendQuote(quote, lines)).toBeNull();
    expect(now().status).toBe('draft');
  });

  it('refuses a change that was asked for while it was busy', async () => {
    const sending = sendQuote(quote, shown());
    const late = updateLine(quote.id, 'ijs', { unit_price_incl: 99 });
    await sending;
    await expect(late).rejects.toBeInstanceOf(NotADraft);
    expect(now()).toEqual({ status: 'sent', total: 30, lines: { ijs: 10, glas: 20 } });
  });

  it('lets that change through when sending fails', async () => {
    db.fail('quotes:update', 'refuse', 1);
    const sending = sendQuote(quote, shown());
    const late = updateLine(quote.id, 'ijs', { unit_price_incl: 99 });
    await expect(sending).rejects.toBeTruthy();
    await late;
    expect(now()).toMatchObject({ status: 'draft', total: 119 });
  });

  it('does not send a quote again that has moved on', async () => {
    elsewhere('accepted')();
    await expect(sendQuote(quote, shown())).rejects.toBeInstanceOf(NotADraft);
    expect(now().status).toBe('accepted');
  });

  it('knows its own earlier try, when the answer was lost with the connection', async () => {
    db.fail('quotes:update', 'lose', 1);
    db.fail('quotes:select', 'refuse', 1);
    await expect(sendQuote(quote, shown())).rejects.toBeTruthy();
    const first = db.rows('quotes')[0].sent_at;
    expect(await sendQuote(quote, shown())).toMatchObject({ sent_at: first });
  });
});

describe('moveQuote', () => {
  it('only moves on from the status you saw', async () => {
    expect(await moveQuote(quote.id, 'sent', { status: 'accepted' })).toBeNull();
    expect(now().status).toBe('draft');
    send();
    expect(await moveQuote(quote.id, 'sent', { status: 'accepted' })).toEqual({ status: 'accepted' });
  });
});

describe('sentAmount', () => {
  it.each([
    ['Offerte OF-2026-016 gemarkeerd als verstuurd (€ 1.325)', 1325],
    ['Offerte OF-2026-016 gemarkeerd als verstuurd (€\u00a01.487,50)', 1487.5],
    ['Offerte OF-2026-016 gemarkeerd als verstuurd', null],
  ])('reads %s', (text, amount) => { expect(sentAmount(text)).toBe(amount); });
});
