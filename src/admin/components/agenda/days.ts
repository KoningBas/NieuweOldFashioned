// Calendar arithmetic and the state of a day. Days are 'YYYY-MM-DD' strings and
// every step goes through the calendar, never through milliseconds: the week
// the clock changes has a day of 23 or 25 hours.

import { formatDateLongNL, parseDateOnly, toDateOnly } from '../../../shared/lib/format';
import { normalizeStatus, type CanonicalStatus } from '../../../shared/lib/workflow';
import type { BlockedDate, QuoteStatus } from '../../../shared/types/db';

export type View = 'maand' | 'week';

/** The day in the address bar, or null when it is not a real one. */
export function parseDay(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  // 30 February would silently become 2 March.
  return toDateOnly(parseDateOnly(value)) === value ? value : null;
}

export function addDays(day: string, days: number): string {
  const d = parseDateOnly(day);
  return toDateOnly(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** The same day of another month, or that month's last day. */
export function addMonths(day: string, months: number): string {
  const d = parseDateOnly(day);
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0);
  return toDateOnly(new Date(last.getFullYear(), last.getMonth(), Math.min(d.getDate(), last.getDate())));
}

/** 0 is Monday. */
const weekdayIndex = (day: string) => (parseDateOnly(day).getDay() + 6) % 7;

export const startOfWeek = (day: string) => addDays(day, -weekdayIndex(day));
export const startOfMonth = (day: string) => `${day.slice(0, 7)}-01`;

export function weekOf(day: string): string[] {
  const monday = startOfWeek(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The weeks that touch this month, whole, from Monday. */
export function weeksOfMonth(day: string): string[][] {
  const weeks: string[][] = [];
  const last = addDays(addMonths(startOfMonth(day), 1), -1);
  for (let monday = startOfWeek(startOfMonth(day)); monday <= last; monday = addDays(monday, 7)) {
    weeks.push(weekOf(monday));
  }
  return weeks;
}

export function samePeriod(view: View, a: string, b: string): boolean {
  return view === 'week' ? startOfWeek(a) === startOfWeek(b) : startOfMonth(a) === startOfMonth(b);
}

/** Where "Vorige" and "Volgende" go. */
export function shiftPeriod(view: View, day: string, by: number): string {
  return view === 'week' ? addDays(startOfWeek(day), by * 7) : addMonths(startOfMonth(day), by);
}

/** The one day in the grid that Tab lands on. */
export function tabStop(view: View, anchor: string, cursor: string | null, today: string): string {
  if (cursor && samePeriod(view, cursor, anchor)) return cursor;
  if (samePeriod(view, today, anchor)) return today;
  return view === 'week' ? startOfWeek(anchor) : startOfMonth(anchor);
}

/** Where a key takes you from `day`, or null when the grid does not use it. */
export function dayForKey(key: string, day: string): string | null {
  switch (key) {
    case 'ArrowLeft': return addDays(day, -1);
    case 'ArrowRight': return addDays(day, 1);
    case 'ArrowUp': return addDays(day, -7);
    case 'ArrowDown': return addDays(day, 7);
    case 'Home': return startOfWeek(day);
    case 'End': return addDays(startOfWeek(day), 6);
    case 'PageUp': return addMonths(day, -1);
    case 'PageDown': return addMonths(day, 1);
    default: return null;
  }
}

const MONTH_YEAR = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });
const MONTH_YEAR_SHORT = new Intl.DateTimeFormat('nl-NL', { month: 'short', year: 'numeric' });
const DAY_MONTH = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long' });
const DAY_MONTH_SHORT = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "28 december" */
export const dayMonth = (day: string) => DAY_MONTH.format(parseDateOnly(day));
/** "1 jan" */
export const dayMonthShort = (day: string) => DAY_MONTH_SHORT.format(parseDateOnly(day));

/** "December 2026", "21 t/m 27 december 2026", "28 dec 2026 t/m 3 jan 2027".
 *  Short, for the smallest phones: "Dec 2026", "28 dec t/m 3 jan 2027". */
export function periodLabel(view: View, day: string, short = false): string {
  if (view === 'maand') return capitalize((short ? MONTH_YEAR_SHORT : MONTH_YEAR).format(parseDateOnly(day)));
  const week = weekOf(day);
  const [first, last] = [week[0], week[6]];
  const year = last.slice(0, 4);
  if (startOfMonth(first) === startOfMonth(last)) {
    return `${parseDateOnly(first).getDate()} t/m ${(short ? dayMonthShort : dayMonth)(last)} ${year}`;
  }
  const firstYear = short || first.slice(0, 4) === year ? '' : ` ${first.slice(0, 4)}`;
  return `${dayMonthShort(first)}${firstYear} t/m ${dayMonthShort(last)} ${year}`;
}

// --- What is on a day ------------------------------------------------------

/** The day is yours, it is promised, or it is still a question. */
export type EventKind = 'booked' | 'quoted' | 'lead';

export const KIND_LABELS: Record<EventKind, string> = {
  booked: 'Geboekt',
  quoted: 'Offerte verstuurd',
  lead: 'Aanvraag',
};

const KINDS: Record<CanonicalStatus, EventKind | null> = {
  new: 'lead',
  reviewed: 'lead',
  quoted: 'quoted',
  booked: 'booked',
  completed: 'booked',
  invoiced: 'booked',
  paid: 'booked',
  declined: null,
  cancelled: null,
};

/** Null for a job that was called off: it does not take up the day. */
export const kindOf = (status: QuoteStatus): EventKind | null => KINDS[normalizeStatus(status)];

const RANK: EventKind[] = ['booked', 'quoted', 'lead'];

/** Per day, booked first, then by time. */
export function eventsByDay<E extends { event_date: string; event_time: string | null; status: QuoteStatus }>(
  requests: E[],
): Map<string, E[]> {
  const byDay = new Map<string, E[]>();
  for (const r of requests) {
    if (!kindOf(r.status)) continue;
    const list = byDay.get(r.event_date);
    if (list) list.push(r);
    else byDay.set(r.event_date, [r]);
  }
  // No time given goes last.
  const key = (e: E) => `${RANK.indexOf(kindOf(e.status)!)} ${e.event_time ?? '99'}`;
  for (const list of byDay.values()) list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  return byDay;
}

export interface Day<E> {
  date: string;
  events: E[];
  block: BlockedDate | null;
  /** This weekday is off in the opening hours. */
  closed: boolean;
}

export type DayState = 'blocked' | 'booked' | 'closed' | 'free';

/** What counts most when somebody asks for this day. */
export function dayState(day: Day<{ status: QuoteStatus }>): DayState {
  if (day.block) return 'blocked';
  if (day.events.some((e) => kindOf(e.status) === 'booked')) return 'booked';
  return day.closed ? 'closed' : 'free';
}

const STATE_WORDS: Record<DayState, string> = {
  blocked: 'geblokkeerd',
  booked: 'bezet',
  closed: 'gesloten',
  free: 'vrij',
};

/** The day read out in full: "maandag 28 december 2026, 1 evenement, bezet". */
export function dayLabel(day: Day<{ status: QuoteStatus }>, today: string): string {
  const n = day.events.length;
  return [
    formatDateLongNL(day.date),
    day.date === today && 'vandaag',
    n === 0 ? 'geen evenementen' : n === 1 ? '1 evenement' : `${n} evenementen`,
    STATE_WORDS[dayState(day)],
  ].filter(Boolean).join(', ');
}
