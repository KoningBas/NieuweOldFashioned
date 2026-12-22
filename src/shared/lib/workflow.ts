// Status chain, transitions and the dashboard attention signals.
// Pure functions, no React, no Supabase — everything here is unit-testable.

import type { Quote, QuoteRequest, QuoteStatus } from '../types/db';
import { parseDateOnly, toDateOnly } from './format';

/** Canonical status: migration 0003 renames 'confirmed' to 'booked', but the
 *  UI must render correctly against a database where it has not run yet. */
export type CanonicalStatus = Exclude<QuoteStatus, 'confirmed'>;

export function normalizeStatus(status: QuoteStatus): CanonicalStatus {
  return status === 'confirmed' ? 'booked' : status;
}

/** The forward chain, in order. Side exits (declined/cancelled) sit outside it. */
export const STATUS_CHAIN: CanonicalStatus[] = [
  'new', 'reviewed', 'quoted', 'booked', 'completed', 'invoiced', 'paid',
];

export const STATUS_LABELS: Record<CanonicalStatus, string> = {
  new: 'Nieuw',
  reviewed: 'Bekeken',
  quoted: 'Offerte verstuurd',
  booked: 'Geboekt',
  completed: 'Uitgevoerd',
  invoiced: 'Gefactureerd',
  paid: 'Betaald',
  declined: 'Afgewezen',
  cancelled: 'Geannuleerd',
};

/** A job that will never happen. The only statuses that archive on their own. */
export const DEAD_STATUSES: CanonicalStatus[] = ['declined', 'cancelled'];

export function isDead(status: QuoteStatus): boolean {
  return DEAD_STATUSES.includes(normalizeStatus(status));
}

type DatedRequest = Pick<QuoteRequest, 'status' | 'event_date'>;

/**
 * Archive is a matter of time, not of bookkeeping.
 *
 * Paying up front is normal here, so 'Betaald' says nothing about whether the
 * bar still has to be loaded into the van. A job leaves the working set when
 * its date has passed, or when it was called off — never because an invoice
 * was settled early.
 */
export function isArchived(request: DatedRequest, today: string = toDateOnly(new Date())): boolean {
  return isDead(request.status) || request.event_date < today;
}

/** Still to be done: the date has not passed and the job is still on. */
export function isUpcoming(request: DatedRequest, today: string = toDateOnly(new Date())): boolean {
  return !isArchived(request, today);
}

const MS_PER_DAY = 86_400_000;

/** Calendar days from today to the event. 0 is today, negative is past. */
export function daysUntil(eventDate: string, today: Date): number {
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parseDateOnly(eventDate).getTime() - from.getTime()) / MS_PER_DAY);
}

/**
 * Which transitions the status control offers.
 * - Forward: one step along the chain.
 * - Backward: any earlier chain step (undoing a mis-click must always work).
 * - declined: only while still a lead (new/reviewed/quoted).
 * - cancelled: only once booked and not yet paid.
 * - paid is terminal apart from the undo back to invoiced.
 */
export function allowedTransitions(from: QuoteStatus): CanonicalStatus[] {
  const s = normalizeStatus(from);
  if (s === 'declined' || s === 'cancelled') {
    // Reopen a dead lead: back to where it can be picked up again.
    return ['new', 'reviewed', 'quoted'];
  }
  const i = STATUS_CHAIN.indexOf(s);
  const targets: CanonicalStatus[] = [];
  for (let j = 0; j < STATUS_CHAIN.length; j++) {
    if (j === i) continue;
    if (j === i + 1) targets.push(STATUS_CHAIN[j]);       // one step forward
    if (j < i && s !== 'paid') targets.push(STATUS_CHAIN[j]); // undo backward
  }
  if (s === 'paid') targets.push('invoiced');              // only undo from paid
  if (s === 'new' || s === 'reviewed' || s === 'quoted') targets.push('declined');
  if (s === 'booked' || s === 'completed' || s === 'invoiced') targets.push('cancelled');
  return targets;
}

export function isTransitionAllowed(from: QuoteStatus, to: QuoteStatus): boolean {
  return allowedTransitions(from).includes(normalizeStatus(to));
}

/**
 * Whether a quote that is sent or accepted takes its request along to `step`.
 * The quote is the evidence, so it may skip steps the status menu does not
 * offer and it reopens a dead lead. A job that is further along stays put.
 */
export function quoteAdvances(from: QuoteStatus, step: 'quoted' | 'booked'): boolean {
  const s = normalizeStatus(from);
  return isDead(s) || STATUS_CHAIN.indexOf(s) < STATUS_CHAIN.indexOf(step);
}

// --- Dashboard attention signals -------------------------------------------

export type SignalKind = 'packing_missing' | 'packing_stale' | 'unanswered' | 'quote_silent';

export interface AttentionSignal {
  kind: SignalKind;
  requestId: string;
  /** Who/what the row is about, e.g. "Jansen, bruiloft". */
  title: string;
  /** What is wrong, e.g. "over 3 dagen, nog geen paklijst". */
  detail: string;
  /** The day of the job, e.g. "12 sep", on one line wherever it is shown. */
  date: string;
  /** Sort key, higher is worse. Never rendered. */
  urgency: number;
  href: string;
}

interface SignalSettings {
  nudge_new_days: number;
  nudge_quote_days: number;
}

type SignalRequest = Pick<
  QuoteRequest, 'id' | 'full_name' | 'event_type' | 'event_date' | 'status' | 'created_at' | 'cocktails_updated_at'
>;

/** One packing list per request, as far as the dashboard cares. */
export interface SignalPackingList {
  request_id: string;
  generated_at: string | null;
}

export type SignalQuote = Pick<Quote, 'request_id' | 'status' | 'sent_at'>;

export function daysSince(fromIso: string, today: Date): number {
  // Timestamps compare as instants; date-only strings as local calendar days.
  const from = fromIso.includes('T') ? new Date(fromIso) : parseDateOnly(fromIso);
  return Math.floor((today.getTime() - from.getTime()) / MS_PER_DAY);
}

const NL_DAY_MONTH = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });

function requestTitle(r: SignalRequest): string {
  const surname = r.full_name.trim().split(/\s+/).slice(-1)[0] || r.full_name;
  return `${surname}, ${r.event_type.toLowerCase()}`;
}

function dayMonth(r: SignalRequest): string {
  return NL_DAY_MONTH.format(parseDateOnly(r.event_date)).replace(/ /g, '\u00a0');
}

export function whenLabel(days: number): string {
  if (days === 0) return 'vandaag';
  if (days === 1) return 'morgen';
  return `over ${days} dagen`;
}

/** How far ahead a job starts asking for its packing list. */
export const PACKING_HORIZON_DAYS = 7;

/**
 * Four signals, all derivable from dates and statuses:
 * 1. packing_missing — job within a week, no packing list yet
 * 2. packing_stale   — packing list older than the cocktail choice it is built on
 * 3. unanswered      — new/reviewed older than nudge_new_days
 * 4. quote_silent    — quote sent nudge_quote_days ago, still no answer
 */
export function attentionSignals(
  requests: SignalRequest[],
  packingLists: SignalPackingList[],
  quotes: SignalQuote[],
  settings: SignalSettings,
  today: Date,
): AttentionSignal[] {
  const signals: AttentionSignal[] = [];
  const todayOnly = toDateOnly(today);
  const listByRequest = new Map(packingLists.map((l) => [l.request_id, l]));

  // A request can carry several versions; the customer answers the newest one.
  const lastSent = new Map<string, string>();
  for (const q of quotes) {
    if (q.status !== 'sent' || !q.sent_at) continue;
    const known = lastSent.get(q.request_id);
    if (!known || new Date(q.sent_at) > new Date(known)) lastSent.set(q.request_id, q.sent_at);
  }

  for (const r of requests) {
    const status = normalizeStatus(r.status);

    if (isUpcoming(r, todayOnly)) {
      const until = daysUntil(r.event_date, today);
      const list = listByRequest.get(r.id);
      if (!list && until <= PACKING_HORIZON_DAYS) {
        signals.push({
          kind: 'packing_missing', requestId: r.id, title: requestTitle(r), date: dayMonth(r),
          detail: `${whenLabel(until)}, nog geen paklijst`,
          urgency: 1000 - until, href: `/aanvragen/${r.id}?tab=paklijst`,
        });
      } else if (list?.generated_at && r.cocktails_updated_at &&
                 new Date(r.cocktails_updated_at) > new Date(list.generated_at)) {
        signals.push({
          kind: 'packing_stale', requestId: r.id, title: requestTitle(r), date: dayMonth(r),
          detail: `${whenLabel(until)}, paklijst loopt achter op de cocktailkeuze`,
          urgency: 900 - until, href: `/aanvragen/${r.id}?tab=paklijst`,
        });
      }
    }

    if (status === 'new' || status === 'reviewed') {
      const days = daysSince(r.created_at, today);
      if (days >= settings.nudge_new_days) {
        signals.push({
          kind: 'unanswered', requestId: r.id, title: requestTitle(r), date: dayMonth(r),
          detail: `aanvraag ligt ${days} ${days === 1 ? 'dag' : 'dagen'}`,
          urgency: 500 + days, href: `/aanvragen/${r.id}`,
        });
      }
    }

    const sentAt = lastSent.get(r.id);
    if (status === 'quoted' && sentAt && isUpcoming(r, todayOnly)) {
      const days = daysSince(sentAt, today);
      if (days >= settings.nudge_quote_days) {
        signals.push({
          kind: 'quote_silent', requestId: r.id, title: requestTitle(r), date: dayMonth(r),
          detail: `offerte ligt ${days} ${days === 1 ? 'dag' : 'dagen'} bij de klant`,
          // Below every request that has had no answer at all.
          urgency: 499 - 400 / (days + 1), href: `/aanvragen/${r.id}?tab=offerte`,
        });
      }
    }
  }

  return signals.sort((a, b) => b.urgency - a.urgency);
}
