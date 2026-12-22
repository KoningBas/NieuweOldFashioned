// Which requests the Aanvragen screen shows, in what order, and how that choice
// is written in the address. Pure, so it can be tested.

import { toDateOnly } from '../../shared/lib/format';
import { daysSince, daysUntil, isArchived, isDead, normalizeStatus, STATUS_CHAIN, STATUS_LABELS, type CanonicalStatus } from '../../shared/lib/workflow';
import type { QuoteRequest } from '../../shared/types/db';

export type Phase = 'open' | 'offerte' | 'geboekt' | 'archief' | 'alles';
export type Period = 'week' | 'maand';

export const PHASE_LABELS: Record<Phase, string> = {
  open: 'Open', offerte: 'Offerte', geboekt: 'Geboekt', archief: 'Archief', alles: 'Alles',
};
export const PHASES = Object.keys(PHASE_LABELS) as Phase[];
export const FILTER_STATUSES = Object.keys(STATUS_LABELS) as CanonicalStatus[];

export interface RequestFilter {
  phase: Phase;
  period: Period | null;
  status: CanonicalStatus | null;
  query: string;
}

export const DEFAULT_FILTER: RequestFilter = { phase: 'open', period: null, status: null, query: '' };

export type FilterableRequest = Pick<
  QuoteRequest, 'id' | 'full_name' | 'event_city' | 'email' | 'status' | 'event_date' | 'created_at'
>;

const PHASE_STATUSES: Record<Exclude<Phase, 'archief' | 'alles'>, CanonicalStatus[]> = {
  open: ['new', 'reviewed'],
  offerte: ['quoted'],
  geboekt: STATUS_CHAIN.slice(STATUS_CHAIN.indexOf('booked')),
};

const canHold = (phase: Phase, status: CanonicalStatus) =>
  phase === 'archief' || phase === 'alles' || PHASE_STATUSES[phase].includes(status);

export function withPhase(filter: RequestFilter, phase: Phase): RequestFilter {
  return { ...filter, phase, status: filter.status && canHold(phase, filter.status) ? filter.status : null };
}

export function withStatus(filter: RequestFilter, status: CanonicalStatus | null): RequestFilter {
  return { ...filter, status, phase: status && !canHold(filter.phase, status) ? 'alles' : filter.phase };
}

/** Also what a period is called: the archive looks back. */
export function periodLabel(period: Period, phase: Phase): string {
  return `${phase === 'archief' ? 'Afgelopen' : 'Komende'} ${period}`;
}

const PERIOD_DAYS: Record<Period, number> = { week: 7, maand: 30 };

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function matcher(filter: RequestFilter, now: Date) {
  const today = toDateOnly(now);
  const query = plain(filter.query.trim());
  const shift = (days: number) => toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));
  const days = filter.period ? PERIOD_DAYS[filter.period] : 0;
  const [from, to] = filter.phase === 'archief' ? [shift(-days), today] : [today, shift(days)];

  return (r: FilterableRequest) => {
    const status = normalizeStatus(r.status);
    const archived = isArchived(r, today);
    if (filter.phase === 'archief' && !archived) return false;
    if (filter.phase !== 'archief' && filter.phase !== 'alles' && (archived || !canHold(filter.phase, status))) return false;
    if (filter.status && status !== filter.status) return false;
    if (filter.period && (r.event_date < from || r.event_date > to)) return false;
    return !query || [r.full_name, r.event_city, r.email].some((text) => plain(text).includes(query));
  };
}

/** Work ahead soonest first, then the archive newest first. */
export function selectRequests<R extends FilterableRequest>(requests: R[], filter: RequestFilter, now: Date): R[] {
  const today = toDateOnly(now);
  const rows = requests.filter(matcher(filter, now));
  const ahead = rows.filter((r) => !isArchived(r, today)).sort((a, b) => a.event_date.localeCompare(b.event_date));
  const past = rows.filter((r) => isArchived(r, today)).sort((a, b) => b.event_date.localeCompare(a.event_date));
  return [...ahead, ...past];
}

const count = (requests: FilterableRequest[], filter: RequestFilter, now: Date) =>
  requests.filter(matcher(filter, now)).length;

export function countPhases(requests: FilterableRequest[], filter: RequestFilter, now: Date): Record<Phase, number> {
  return Object.fromEntries(PHASES.map((phase) => [phase, count(requests, withPhase(filter, phase), now)])) as Record<Phase, number>;
}

export function countStatuses(requests: FilterableRequest[], filter: RequestFilter, now: Date): Record<CanonicalStatus, number> {
  return Object.fromEntries(
    FILTER_STATUSES.map((status) => [status, count(requests, withStatus(filter, status), now)]),
  ) as Record<CanonicalStatus, number>;
}

export function readFilter(params: URLSearchParams): RequestFilter {
  const period = params.get('periode');
  const status = params.get('status') === 'confirmed' ? 'booked' : params.get('status');
  const phase = params.get('fase') ?? (period === 'archief' ? 'archief' : null);
  return withStatus({
    phase: PHASES.includes(phase as Phase) ? (phase as Phase) : DEFAULT_FILTER.phase,
    period: period === 'week' || period === 'maand' ? period : null,
    status: null,
    query: params.get('q') ?? '',
  }, FILTER_STATUSES.includes(status as CanonicalStatus) ? (status as CanonicalStatus) : null);
}

export function writeFilter(filter: RequestFilter): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.phase !== DEFAULT_FILTER.phase) params.set('fase', filter.phase);
  if (filter.period) params.set('periode', filter.period);
  if (filter.status) params.set('status', filter.status);
  if (filter.query.trim()) params.set('q', filter.query);
  return params;
}

export interface Term {
  text: string;
  urgent: boolean;
}

const inDays = (n: number) => `${n} ${n === 1 ? 'dag' : 'dagen'}`;

/** How long a request or quote has been waiting, or how far off a job is. The
 *  warning follows the same settings as "Eerst dit" on Vandaag. */
export function term(
  request: Pick<QuoteRequest, 'status' | 'event_date' | 'created_at'>,
  quoteSentAt: string | undefined,
  nudge: { nudge_new_days: number; nudge_quote_days: number },
  now: Date,
): Term | null {
  if (isDead(request.status) || isArchived(request, toDateOnly(now))) return null;
  const status = normalizeStatus(request.status);

  if (status === 'quoted' && quoteSentAt) {
    const days = daysSince(quoteSentAt, now);
    if (days <= 0) return { text: 'vandaag verstuurd', urgent: false };
    return { text: `${inDays(days)} bij de klant`, urgent: days >= nudge.nudge_quote_days };
  }
  if (status === 'new' || status === 'reviewed' || status === 'quoted') {
    const days = daysSince(request.created_at, now);
    if (days <= 0) return { text: 'vandaag binnen', urgent: false };
    return { text: `wacht ${inDays(days)}`, urgent: status !== 'quoted' && days >= nudge.nudge_new_days };
  }
  const until = daysUntil(request.event_date, now);
  return { text: until === 0 ? 'vandaag' : until === 1 ? 'morgen' : `over ${inDays(until)}`, urgent: false };
}
