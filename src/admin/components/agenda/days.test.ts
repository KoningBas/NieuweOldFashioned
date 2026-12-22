import { afterAll, describe, expect, it, vi } from 'vitest';
import type { BlockedDate, QuoteStatus } from '../../../shared/types/db';
import {
  addDays, addMonths, dayForKey, dayLabel, dayState, eventsByDay, parseDay, periodLabel, samePeriod,
  shiftPeriod, startOfWeek, tabStop, weekOf, weeksOfMonth, type Day,
} from './days';

// Before the imports: a date formatter keeps the time zone it was made in.
const zone = vi.hoisted(() => {
  const before = process.env.TZ;
  process.env.TZ = 'Europe/Amsterdam';
  return before;
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe('parseDay', () => {
  it('takes real days only', () => {
    expect(parseDay('2026-12-28')).toBe('2026-12-28');
    expect(parseDay('2028-02-29')).toBe('2028-02-29');
    for (const bad of [null, '', 'morgen', '2026-2-3', '2026-02-30', '2026-13-01', '2027-02-29']) {
      expect(parseDay(bad)).toBeNull();
    }
  });
});

describe('weeksOfMonth', () => {
  it('starts on Monday and runs over the turn of the year', () => {
    const weeks = weeksOfMonth('2026-12-22');
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe('2026-11-30');
    expect(weeks[4]).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
    ]);
    expect(weeksOfMonth('2027-01-01')[0]).toEqual(weeks[4]);
  });

  it('takes as many weeks as the month touches', () => {
    expect(weeksOfMonth('2027-02-10')).toHaveLength(4); // starts on Monday, 28 days
    expect(weeksOfMonth('2026-08-10')).toHaveLength(6); // starts on Saturday
  });

  it('holds every day once in the months the clock changes', () => {
    for (const [month, days] of [['2026-03', 31], ['2026-10', 31]] as const) {
      const inMonth = weeksOfMonth(`${month}-15`).flat().filter((d) => d.startsWith(month));
      expect(new Set(inMonth).size).toBe(days);
      expect(inMonth).toHaveLength(days);
    }
  });
});

describe('weeks around the clock change', () => {
  it('has seven days in the weeks of 29 March and 25 October 2026', () => {
    expect(weekOf('2026-03-29')).toEqual([
      '2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29',
    ]);
    expect(weekOf('2026-10-25')[6]).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(shiftPeriod('week', '2026-03-25', 1)).toBe('2026-03-30');
  });
  it('counts Sunday as the last day', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21');
    expect(startOfWeek('2026-12-28')).toBe('2026-12-28');
  });
});

describe('addMonths', () => {
  it('stops at the last day of a shorter month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
  });
});

describe('moving through the agenda', () => {
  it('goes to the first of the next month, or to the next Monday', () => {
    expect(shiftPeriod('maand', '2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftPeriod('maand', '2027-01-01', -1)).toBe('2026-12-01');
    expect(shiftPeriod('week', '2026-12-31', 1)).toBe('2027-01-04');
    expect(shiftPeriod('week', '2027-01-04', -1)).toBe('2026-12-28');
  });
  it('knows the keys of a date grid', () => {
    const from = '2026-12-30'; // Wednesday
    expect(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'a'].map((k) => dayForKey(k, from)))
      .toEqual(['2026-12-29', '2026-12-31', '2026-12-23', '2027-01-06', '2026-12-28', '2027-01-03', '2026-11-30', '2027-01-30', null]);
  });
  it('puts the tab stop on the last used day, then today, then the first day', () => {
    expect(tabStop('maand', '2026-12-01', '2026-12-28', '2026-12-22')).toBe('2026-12-28');
    expect(tabStop('maand', '2026-12-01', '2026-11-30', '2026-12-22')).toBe('2026-12-22');
    expect(tabStop('maand', '2027-01-12', '2026-12-28', '2026-12-22')).toBe('2027-01-01');
    expect(tabStop('week', '2027-01-01', null, '2026-12-22')).toBe('2026-12-28');
  });
  it('compares weeks over the turn of the year', () => {
    expect(samePeriod('week', '2026-12-31', '2027-01-02')).toBe(true);
    expect(samePeriod('maand', '2026-12-31', '2027-01-02')).toBe(false);
  });
});

describe('periodLabel', () => {
  it('names the month or the week', () => {
    expect(periodLabel('maand', '2026-12-22')).toBe('December 2026');
    expect(periodLabel('week', '2026-12-22')).toBe('21 t/m 27 december 2026');
    expect(periodLabel('week', '2026-10-01')).toBe('28 sep t/m 4 okt 2026');
    expect(periodLabel('week', '2026-12-31')).toBe('28 dec 2026 t/m 3 jan 2027');
  });
  it('has a short form for a narrow screen', () => {
    expect(periodLabel('maand', '2026-12-22', true)).toBe('Dec 2026');
    expect(periodLabel('week', '2026-12-22', true)).toBe('21 t/m 27 dec 2026');
    expect(periodLabel('week', '2026-12-31', true)).toBe('28 dec t/m 3 jan 2027');
  });
});

describe('what is on a day', () => {
  const event = (id: string, status: QuoteStatus, event_time: string | null = null, event_date = '2026-12-28') =>
    ({ id, status, event_time, event_date });
  const block: BlockedDate = { id: 'b', blocked_date: '2026-12-28', reason: null, created_at: '' };
  const day = (over: Partial<Day<{ status: QuoteStatus }>> = {}) =>
    ({ date: '2026-12-28', events: [], block: null, closed: false, ...over });

  it('sorts booked first, then by time, and drops what was called off', () => {
    const byDay = eventsByDay([
      event('lead', 'new', '12:00:00'), event('off', 'cancelled'), event('late', 'paid', '20:00:00'),
      event('unknown', 'booked'), event('early', 'confirmed', '15:00:00'), event('quote', 'quoted', '10:00:00'),
      event('other', 'new', null, '2026-12-29'),
    ]);
    expect(byDay.get('2026-12-28')!.map((e) => e.id)).toEqual(['early', 'late', 'unknown', 'quote', 'lead']);
    expect(byDay.get('2026-12-29')).toHaveLength(1);
  });

  it('calls a day free while there are only leads on it', () => {
    expect(dayState(day())).toBe('free');
    expect(dayState(day({ events: [event('a', 'new'), event('b', 'quoted')] }))).toBe('free');
    expect(dayState(day({ events: [event('a', 'booked')], closed: true }))).toBe('booked');
    expect(dayState(day({ closed: true }))).toBe('closed');
    expect(dayState(day({ events: [event('a', 'booked')], block }))).toBe('blocked');
  });

  it('reads the day out', () => {
    expect(dayLabel(day({ events: [event('a', 'booked')] }), '2026-12-22'))
      .toBe('maandag 28 december 2026, 1 evenement, bezet');
    expect(dayLabel(day({ block, events: [event('a', 'new'), event('b', 'new')] }), '2026-12-28'))
      .toBe('maandag 28 december 2026, vandaag, 2 evenementen, geblokkeerd');
    expect(dayLabel(day({ closed: true }), '')).toBe('maandag 28 december 2026, geen evenementen, gesloten');
  });
});
