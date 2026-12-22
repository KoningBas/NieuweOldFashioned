import { describe, expect, it } from 'vitest';
import { toDateOnly } from '../shared/lib/format';
import { documentTotals } from '../shared/lib/money';
import { STATUS_LABELS } from '../shared/lib/workflow';
import type { BlockedDate, PackingListItem, Quote, QuoteActivity, QuoteLine, QuoteRequest } from '../shared/types/db';
import { isWriteLabel } from './ReadOnly';
import { buildTables } from './tables';

const read = (now: Date) => {
  const tables = buildTables(now);
  return {
    tables,
    requests: tables.quote_requests as unknown as QuoteRequest[],
    quotes: tables.quotes as unknown as Quote[],
    lines: tables.quote_lines as unknown as QuoteLine[],
    activity: tables.quote_activity as unknown as QuoteActivity[],
    items: tables.packing_list_items as unknown as PackingListItem[],
    blocked: tables.blocked_dates as unknown as BlockedDate[],
  };
};

/** Every weekday, around a new year, a leap day and the change to summer time. */
const DAYS = [
  ...Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 28 + i, 9, 5)),
  new Date(2028, 1, 29, 23, 50), new Date(2027, 2, 28, 0, 5), new Date(2027, 9, 31, 12),
];

describe.each(DAYS)('the invented data on %s', (now) => {
  const { tables, requests, quotes, lines, activity, items, blocked } = read(now);
  const today = toDateOnly(now);

  it('shows every status, and totals that equal their lines', () => {
    expect(new Set(requests.map((r) => r.status))).toEqual(new Set(Object.keys(STATUS_LABELS)));
    expect(new Set(quotes.map((q) => q.status))).toEqual(new Set(['draft', 'sent', 'accepted', 'declined']));
    for (const quote of quotes) {
      const own = lines.filter((l) => l.quote_id === quote.id);
      expect(own.length).toBeGreaterThan(0);
      expect(documentTotals(own).totalIncl).toBe(quote.total_incl);
    }
  });

  it('keeps the order of things', () => {
    for (const r of requests) {
      const done = ['completed', 'invoiced'].includes(r.status);
      if (done) expect(r.event_date < today).toBe(true);
      if (['new', 'reviewed', 'quoted', 'booked', 'declined', 'cancelled'].includes(r.status)) expect(r.event_date >= today).toBe(true);
      const story = activity.filter((a) => a.request_id === r.id);
      expect(story.every((a) => a.created_at >= r.created_at && a.created_at <= now.toISOString())).toBe(true);
    }
    // Two jobs on one evening, or one on a day off, would look like a mistake.
    const evenings = requests.map((r) => r.event_date);
    expect(new Set(evenings).size).toBe(evenings.length);
    expect(blocked.some((b) => evenings.includes(b.blocked_date))).toBe(false);
  });

  it('has a packing list that is half done, and points only at rows that exist', () => {
    const list = tables.packing_lists.find((l) => l.request_id === requests[0].id)!;
    const own = items.filter((i) => i.list_id === list.id);
    const ticked = own.filter((i) => i.is_checked).length / own.length;
    expect(ticked).toBeGreaterThan(0.25);
    expect(ticked).toBeLessThan(0.75);
    const ids = Object.values(tables).flatMap((rows) => rows.map((r) => r.id).filter(Boolean));
    expect(new Set(ids).size).toBe(ids.length);
    for (const row of Object.values(tables).flat()) {
      for (const [column, value] of Object.entries(row)) {
        if (/_id$/.test(column) && column !== 'user_id' && value !== null) expect(ids).toContain(value);
      }
    }
  });
});

it('shows only customers who cannot exist', () => {
  for (const r of read(new Date()).requests) {
    expect(r.email).toMatch(/@example\.com$/);
    expect(r.phone).toMatch(/^06 0000 00\d\d$/);
  }
});

it('knows a button that changes something by its words', () => {
  for (const label of [
    'Paklijst maken', 'Paklijst maken voor Tom', 'Offerte maken', 'Opnieuw maken', 'Basisuitrusting aanmaken', 'Regel toevoegen',
    'Ingrediënt toevoegen', 'Regel zonder omschrijving verwijderen', 'Dag blokkeren', 'Blokkade opheffen', 'Zet op geboekt', 'Heropenen',
    'Offerte is verstuurd', 'Markeren als verstuurd', 'Klant akkoord', 'Klant wijst af', 'Nieuwe versie', 'Nieuw pakket', 'Nieuwe cocktail',
    'Bijwerken', 'Verdeel gelijk', 'Gebeld', 'Gemaild', 'WhatsApp', 'Notitie', 'Opslaan',
  ]) expect(isWriteLabel(label), label).toBe(true);
  for (const label of [
    'Annuleren', 'Klaar', 'Sluiten', 'Uitloggen', 'Filter', 'Filters wissen', 'Toon 3 aanvragen', 'Filter wissen: Nieuw', 'Voorbeeld', 'Recept van 1985',
    'Paklijst van Workshop op Locatie', 'Vodka aanpassen', 'Cocktails aanpassen', 'Vandaag', 'Volgende week', 'Installeren', 'Afdrukken / PDF',
    'Leer twee cocktails maken, inclusief shots en materialen.', 'Melding sluiten',
  ]) expect(isWriteLabel(label), label).toBe(false);
});
