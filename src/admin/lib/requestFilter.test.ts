import { describe, expect, it } from 'vitest';
import {
  countPhases, countStatuses, DEFAULT_FILTER, readFilter, selectRequests, term, withPhase, withStatus, writeFilter,
  type FilterableRequest, type RequestFilter,
} from './requestFilter';

const NOW = new Date(2026, 8, 10, 15, 0);

function request(id: string, status: FilterableRequest['status'], event_date: string, extra: Partial<FilterableRequest> = {}): FilterableRequest {
  return {
    id, status, event_date, created_at: '2026-09-08T09:00:00+00:00',
    full_name: `Klant ${id}`, event_city: 'Rijssen', email: `${id}@example.com`, ...extra,
  };
}

const ROWS = [
  request('new-far', 'new', '2026-12-01'),
  request('new-soon', 'new', '2026-09-12', { full_name: 'Renée Jansen' }),
  request('reviewed', 'reviewed', '2026-10-05', { event_city: 'Almelo' }),
  request('quoted', 'quoted', '2026-09-20'),
  request('booked', 'booked', '2026-09-10'),
  request('old-name', 'confirmed', '2026-09-16'),
  request('paid-ahead', 'paid', '2026-10-30'),
  request('paid-past', 'paid', '2026-09-05'),
  request('new-past', 'new', '2026-08-01'),
  request('declined', 'declined', '2026-11-01'),
  request('cancelled', 'cancelled', '2026-09-09'),
];

const filter = (part: Partial<RequestFilter>): RequestFilter => ({ ...DEFAULT_FILTER, ...part });
const ids = (part: Partial<RequestFilter>) => selectRequests(ROWS, filter(part), NOW).map((r) => r.id);

describe('phases', () => {
  it('holds new and reviewed requests that are still ahead under Open, soonest first', () => {
    expect(ids({ phase: 'open' })).toEqual(['new-soon', 'reviewed', 'new-far']);
  });
  it('holds only sent quotes under Offerte', () => {
    expect(ids({ phase: 'offerte' })).toEqual(['quoted']);
  });
  it('holds booked up to paid under Geboekt, today included, the past not', () => {
    expect(ids({ phase: 'geboekt' })).toEqual(['booked', 'old-name', 'paid-ahead']);
  });
  it('holds what is over or called off under Archief, newest first', () => {
    expect(ids({ phase: 'archief' })).toEqual(['declined', 'cancelled', 'paid-past', 'new-past']);
  });
  it('holds everything under Alles: work ahead first, then the archive', () => {
    expect(ids({ phase: 'alles' })).toEqual([
      'booked', 'new-soon', 'old-name', 'quoted', 'reviewed', 'paid-ahead', 'new-far',
      'declined', 'cancelled', 'paid-past', 'new-past',
    ]);
  });
  it('puts every request in exactly one phase besides Alles', () => {
    const counts = countPhases(ROWS, DEFAULT_FILTER, NOW);
    expect(counts).toEqual({ open: 3, offerte: 1, geboekt: 3, archief: 4, alles: 11 });
  });
});

describe('period, status and search', () => {
  it('looks ahead a week or a month', () => {
    expect(ids({ phase: 'open', period: 'week' })).toEqual(['new-soon']);
    expect(ids({ phase: 'open', period: 'maand' })).toEqual(['new-soon', 'reviewed']);
  });
  it('looks back in the archive', () => {
    expect(ids({ phase: 'archief', period: 'week' })).toEqual(['cancelled', 'paid-past']);
  });
  it('filters on one status and treats the old name as booked', () => {
    expect(ids({ phase: 'geboekt', status: 'booked' })).toEqual(['booked', 'old-name']);
    expect(ids({ phase: 'alles', status: 'paid' })).toEqual(['paid-ahead', 'paid-past']);
  });
  it('searches name, city and email without minding capitals or accents', () => {
    expect(ids({ phase: 'alles', query: ' renee ' })).toEqual(['new-soon']);
    expect(ids({ phase: 'alles', query: 'ALMELO' })).toEqual(['reviewed']);
    expect(ids({ phase: 'alles', query: 'paid-past@' })).toEqual(['paid-past']);
  });
  it('counts each phase within the other choices, so no number promises hidden rows', () => {
    expect(countPhases(ROWS, filter({ query: 'almelo' }), NOW)).toEqual({ open: 1, offerte: 0, geboekt: 0, archief: 0, alles: 1 });
  });
  it('counts per status what choosing it would show', () => {
    const counts = countStatuses(ROWS, filter({ phase: 'open' }), NOW);
    expect(counts.new).toBe(2);
    // Open cannot hold paid requests, so choosing it looks in Alles.
    expect(counts.paid).toBe(2);
  });
});

describe('choices that exclude each other', () => {
  it('moves to Alles when the phase cannot hold the status', () => {
    expect(withStatus(filter({ phase: 'open' }), 'paid').phase).toBe('alles');
    expect(withStatus(filter({ phase: 'geboekt' }), 'paid').phase).toBe('geboekt');
    expect(withStatus(filter({ phase: 'archief' }), 'paid').phase).toBe('archief');
  });
  it('drops the status when the new phase cannot hold it', () => {
    expect(withPhase(filter({ phase: 'geboekt', status: 'paid' }), 'open').status).toBeNull();
    expect(withPhase(filter({ phase: 'geboekt', status: 'paid' }), 'archief').status).toBe('paid');
  });
});

describe('the address', () => {
  const read = (query: string) => readFilter(new URLSearchParams(query));
  it('is empty for the default and survives a round trip', () => {
    expect(writeFilter(DEFAULT_FILTER).toString()).toBe('');
    const all = filter({ phase: 'archief', period: 'maand', status: 'paid', query: 'jansen & co' });
    expect(read(writeFilter(all).toString())).toEqual(all);
  });
  it('ignores what it does not know', () => {
    expect(read('fase=onzin&periode=x&status=y&iets=1')).toEqual(DEFAULT_FILTER);
  });
  it('understands the old names', () => {
    expect(read('periode=archief').phase).toBe('archief');
    expect(read('periode=komend')).toEqual(DEFAULT_FILTER);
    expect(read('status=confirmed')).toMatchObject({ status: 'booked', phase: 'alles' });
    expect(read('status=new')).toMatchObject({ status: 'new', phase: 'open' });
  });
});

describe('term', () => {
  const nudge = { nudge_new_days: 3, nudge_quote_days: 7 };
  const at = (r: FilterableRequest, sentAt?: string) => term(r, sentAt, nudge, NOW);
  it('counts how long an unanswered request waits and warns from the setting on', () => {
    expect(at(request('a', 'new', '2026-12-01', { created_at: '2026-09-10T08:00:00+00:00' }))).toEqual({ text: 'vandaag binnen', urgent: false });
    expect(at(request('a', 'new', '2026-12-01', { created_at: '2026-09-09T08:00:00+00:00' }))).toEqual({ text: 'wacht 1 dag', urgent: false });
    expect(at(request('a', 'reviewed', '2026-12-01', { created_at: '2026-09-07T08:00:00+00:00' }))).toEqual({ text: 'wacht 3 dagen', urgent: true });
  });
  it('counts how long a quote lies with the customer', () => {
    const r = request('a', 'quoted', '2026-12-01', { created_at: '2026-08-01T08:00:00+00:00' });
    expect(at(r, '2026-09-05T08:00:00+00:00')).toEqual({ text: '5 dagen bij de klant', urgent: false });
    expect(at(r, '2026-09-03T08:00:00+00:00')).toEqual({ text: '7 dagen bij de klant', urgent: true });
    expect(at(r, '2026-09-10T08:00:00+00:00')).toEqual({ text: 'vandaag verstuurd', urgent: false });
  });
  it('does not warn about a quote it has no sent date for', () => {
    expect(at(request('a', 'quoted', '2026-12-01', { created_at: '2026-08-31T08:00:00+00:00' }))).toEqual({ text: 'wacht 10 dagen', urgent: false });
  });
  it('counts down to a booked job, without a warning colour', () => {
    expect(at(request('a', 'booked', '2026-09-10'))).toEqual({ text: 'vandaag', urgent: false });
    expect(at(request('a', 'booked', '2026-09-11'))).toEqual({ text: 'morgen', urgent: false });
    expect(at(request('a', 'paid', '2026-09-16'))).toEqual({ text: 'over 6 dagen', urgent: false });
  });
  it('is silent about the archive', () => {
    expect(at(request('a', 'new', '2026-08-01'))).toBeNull();
    expect(at(request('a', 'declined', '2026-12-01'))).toBeNull();
  });
});
