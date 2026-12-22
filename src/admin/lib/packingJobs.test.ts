import { describe, expect, it } from 'vitest';
import { packingDeadline, packingGroups } from './packingJobs';

const now = new Date(2026, 11, 30, 21, 0); // 30 december 2026
const job = (event_date: string, status: 'booked' | 'paid' | 'new' | 'cancelled' | 'declined' = 'booked') => ({ event_date, status });

describe('packingGroups', () => {
  it('puts the soonest first and yesterday apart, over the turn of the year', () => {
    const groups = packingGroups([
      job('2027-02-01'), job('2027-01-02', 'paid'), job('2026-12-30'), job('2026-12-29'), job('2026-12-31', 'new'),
      job('2026-12-31', 'cancelled'), job('2027-01-01', 'declined'),
    ], now);
    expect(groups.ahead.map((g) => [g.label, g.jobs.map((j) => j.event_date)])).toEqual([
      ['Vandaag', ['2026-12-30']],
      ['Komende 7 dagen', ['2026-12-31', '2027-01-02']],
      ['Later', ['2027-02-01']],
    ]);
    expect(groups.past.map((j) => j.event_date)).toEqual(['2026-12-29']);
  });
});

describe('packingDeadline', () => {
  const half = { total: 10, checked: 4 };
  it('warns for a missing or empty list within a week', () => {
    expect(packingDeadline(job('2027-01-06'), null, now)).toEqual({ label: 'over 7 dagen', urgent: true });
    expect(packingDeadline(job('2027-01-06'), { total: 0, checked: 0 }, now).urgent).toBe(true);
    expect(packingDeadline(job('2027-01-07'), null, now)).toEqual({ label: 'over 8 dagen', urgent: false });
  });
  it('warns for a half-packed list from the day before', () => {
    expect(packingDeadline(job('2027-01-01'), half, now).urgent).toBe(false);
    expect(packingDeadline(job('2026-12-31'), half, now)).toEqual({ label: 'morgen', urgent: true });
    expect(packingDeadline(job('2026-12-30'), half, now)).toEqual({ label: 'vandaag', urgent: true });
  });
  it('is quiet once packed or over', () => {
    expect(packingDeadline(job('2026-12-30'), { total: 3, checked: 3 }, now).urgent).toBe(false);
    expect(packingDeadline(job('2026-12-29'), null, now)).toEqual({ label: 'gisteren', urgent: false });
  });
});
