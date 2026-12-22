// What the Vandaag screen shows, worked out from the loaded rows. Pure, so the
// numbers can be tested.

import { parseDateOnly, toDateOnly } from '../../shared/lib/format';
import { daysUntil, isDead, isUpcoming, normalizeStatus } from '../../shared/lib/workflow';
import type { Quote, QuoteRequest } from '../../shared/types/db';

/** How far the screen looks ahead. A month of work fits on it. */
export const HORIZON_DAYS = 30;

export interface Progress {
  total: number;
  checked: number;
}

type FigureRequest = Pick<QuoteRequest, 'status' | 'event_date'>;
type FigureQuote = Pick<Quote, 'status' | 'total_incl' | 'valid_until' | 'accepted_at'>;

export interface Figures {
  month: { revenue: number; jobs: number };
  year: { revenue: number; jobs: number };
  openQuotes: { count: number; value: number };
  newRequests: number;
}

export function figures(requests: FigureRequest[], quotes: FigureQuote[], now: Date): Figures {
  const today = toDateOnly(now);
  const y = now.getFullYear();
  const m = now.getMonth();

  // Revenue comes from accepted quotes, never from wizard estimates.
  const accepted = quotes
    .filter((q) => q.status === 'accepted' && q.accepted_at)
    .map((q) => ({ on: q.accepted_at!.slice(0, 10), total: q.total_incl }));
  // Jobs count on the day they happen, whatever the quote did.
  const live = requests.filter((r) => !isDead(r.status));

  const between = (from: Date, to: Date) => {
    const [first, last] = [toDateOnly(from), toDateOnly(to)];
    return {
      revenue: accepted.filter((q) => q.on >= first && q.on <= last).reduce((sum, q) => sum + q.total, 0),
      jobs: live.filter((r) => r.event_date >= first && r.event_date <= last).length,
    };
  };
  const open = quotes.filter((q) => q.status === 'sent' && q.valid_until >= today);

  return {
    month: between(new Date(y, m, 1), new Date(y, m + 1, 0)),
    year: between(new Date(y, 0, 1), new Date(y, 11, 31)),
    openQuotes: { count: open.length, value: open.reduce((sum, q) => sum + q.total_incl, 0) },
    newRequests: requests.filter((r) => normalizeStatus(r.status) === 'new').length,
  };
}

/** Requests nobody has answered yet, overdue or not. */
export function waitingRequests(requests: Pick<QuoteRequest, 'status'>[]): number {
  return requests.filter((r) => ['new', 'reviewed'].includes(normalizeStatus(r.status))).length;
}

/** Jobs within the horizon, soonest first. */
export function upcomingJobs<R extends FigureRequest>(requests: R[], now: Date): R[] {
  const today = toDateOnly(now);
  return requests
    .filter((r) => isUpcoming(r, today) && daysUntil(r.event_date, now) <= HORIZON_DAYS)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));
}

export interface JobGroup<R> {
  label: string;
  jobs: R[];
}

/** "Load the van tonight" apart from "later". */
export function groupByWhen<R extends FigureRequest>(jobs: R[], now: Date): JobGroup<R>[] {
  const groups: JobGroup<R>[] = [];
  for (const job of jobs) {
    const until = daysUntil(job.event_date, now);
    const label = until <= 0 ? 'Vandaag' : until <= 7 ? 'Komende 7 dagen' : 'Later';
    const last = groups[groups.length - 1];
    if (last?.label === label) last.jobs.push(job);
    else groups.push({ label, jobs: [job] });
  }
  return groups;
}

/** Ticked and total per packing list. */
export function countItems(items: { list_id: string; is_checked: boolean }[]): Map<string, Progress> {
  const byList = new Map<string, Progress>();
  for (const item of items) {
    const entry = byList.get(item.list_id) ?? { total: 0, checked: 0 };
    entry.total += 1;
    if (item.is_checked) entry.checked += 1;
    byList.set(item.list_id, entry);
  }
  return byList;
}

const WEEKDAY = new Intl.DateTimeFormat('nl-NL', { weekday: 'short' });
const MONTH = new Intl.DateTimeFormat('nl-NL', { month: 'short' });

export function dateParts(date: string) {
  const day = parseDateOnly(date);
  return { weekday: WEEKDAY.format(day), day: day.getDate(), month: MONTH.format(day) };
}
