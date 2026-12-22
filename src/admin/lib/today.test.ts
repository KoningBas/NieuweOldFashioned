import { describe, expect, it } from 'vitest';
import { countItems, figures, groupByWhen, upcomingJobs, waitingRequests } from './today';

const now = new Date(2026, 6, 18, 21, 30); // 18 juli 2026, 's avonds

const quote = (over: Partial<Parameters<typeof figures>[1][number]>) => ({
  status: 'accepted' as const, total_incl: 100, valid_until: '2026-12-31', accepted_at: '2026-07-10T10:00:00Z', ...over,
});
const job = (event_date: string, status: 'new' | 'booked' | 'cancelled' | 'declined' | 'paid' = 'booked') => ({ event_date, status });

describe('figures', () => {
  it('counts revenue in the month and year a quote was accepted', () => {
    const f = figures([], [
      quote({ total_incl: 1000 }),
      quote({ total_incl: 250.5, accepted_at: '2026-07-01T00:00:00Z' }),
      quote({ total_incl: 400, accepted_at: '2026-06-30T20:00:00Z' }),
      quote({ total_incl: 900, accepted_at: '2025-12-31T10:00:00Z' }),
      quote({ total_incl: 50, accepted_at: null }),
      quote({ total_incl: 75, status: 'sent', accepted_at: null }),
    ], now);
    expect(f.month.revenue).toBe(1250.5);
    expect(f.year.revenue).toBe(1650.5);
  });

  it('counts jobs by event date and leaves out what was called off', () => {
    const f = figures([
      job('2026-07-01'), job('2026-07-31', 'paid'), job('2026-08-01'), job('2026-01-01'),
      job('2026-07-20', 'cancelled'), job('2026-07-21', 'declined'), job('2027-01-01'),
    ], [], now);
    expect(f.month.jobs).toBe(2);
    expect(f.year.jobs).toBe(4);
  });

  it('keeps a quote open through its last valid day', () => {
    const f = figures([], [
      quote({ status: 'sent', total_incl: 300, valid_until: '2026-07-18' }),
      quote({ status: 'sent', total_incl: 500, valid_until: '2026-07-17' }),
      quote({ status: 'draft', total_incl: 700 }),
    ], now);
    expect(f.openQuotes).toEqual({ count: 1, value: 300 });
  });

  it('counts new requests, whatever their date', () => {
    expect(figures([job('2026-07-01', 'new'), job('2026-09-01', 'new'), job('2026-09-01')], [], now).newRequests).toBe(2);
  });
});

describe('upcomingJobs', () => {
  it('runs from today to the horizon, soonest first', () => {
    const jobs = upcomingJobs([
      job('2026-08-17'), job('2026-07-18'), job('2026-08-18'), job('2026-07-17'), job('2026-07-25', 'cancelled'),
    ], now);
    expect(jobs.map((j) => j.event_date)).toEqual(['2026-07-18', '2026-08-17']);
  });
});

describe('groupByWhen', () => {
  it('splits today, this week and later, and skips empty groups', () => {
    const groups = groupByWhen([job('2026-07-18'), job('2026-07-25'), job('2026-07-26')], now);
    expect(groups.map((g) => [g.label, g.jobs.length])).toEqual([['Vandaag', 1], ['Komende 7 dagen', 1], ['Later', 1]]);
    expect(groupByWhen([job('2026-07-26')], now).map((g) => g.label)).toEqual(['Later']);
  });
});

describe('countItems', () => {
  it('counts per list', () => {
    const counts = countItems([
      { list_id: 'a', is_checked: true }, { list_id: 'a', is_checked: false }, { list_id: 'b', is_checked: false },
    ]);
    expect(counts.get('a')).toEqual({ total: 2, checked: 1 });
    expect(counts.get('b')).toEqual({ total: 1, checked: 0 });
  });
});

describe('waitingRequests', () => {
  it('counts every request without an answer, however fresh', () => {
    expect(waitingRequests([{ status: 'new' }, { status: 'reviewed' }, { status: 'quoted' }, { status: 'booked' }, { status: 'declined' }])).toBe(2);
    expect(waitingRequests([{ status: 'quoted' }])).toBe(0);
  });
});
