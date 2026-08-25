import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { AdminLayout } from '../layout/AdminLayout';
import { Badge } from '../components/Badge';
import { SkeletonRows } from '../components/Skeleton';
import { IconInbox, IconSearch } from '../components/icons';
import { EmptyState } from '../components/EmptyState';
import { SEGMENT_GROUP_SCROLL, segmentClass, segmentCountClass } from '../components/segmented';
import { formatDateNL, formatEuro, parseDateOnly, toDateOnly } from '../../shared/lib/format';
import { isArchived, normalizeStatus, STATUS_LABELS, type CanonicalStatus } from '../../shared/lib/workflow';
import type { QuoteRequest } from '../../shared/types/db';

// Tab order follows the pipeline; the archive collects what is finished.
const PIPELINE: CanonicalStatus[] = ['new', 'reviewed', 'quoted', 'booked', 'completed', 'invoiced', 'paid'];

type StatusFilter = 'alle' | CanonicalStatus;
/** The first row picks a window in time; the archive is simply the past. */
type PeriodFilter = 'komend' | 'week' | 'maand' | 'archief';

const PERIODS: { id: PeriodFilter; label: string }[] = [
  { id: 'komend', label: 'Alles' },
  { id: 'week', label: 'Komende week' },
  { id: 'maand', label: 'Komende maand' },
  { id: 'archief', label: 'Archief' },
];

const MS_PER_DAY = 86_400_000;

/** "Termijn" column: how long a lead has been waiting, or how far away a job
 *  is. The one column that makes an old request visible. */
function termijn(r: QuoteRequest, nudgeDays: number): { text: string; urgent: boolean } | null {
  const s = normalizeStatus(r.status);
  if (s === 'new' || s === 'reviewed' || s === 'quoted') {
    const days = Math.floor((Date.now() - new Date(r.created_at).getTime()) / MS_PER_DAY);
    if (days <= 0) return { text: 'vandaag binnen', urgent: false };
    return { text: `ligt ${days} ${days === 1 ? 'dag' : 'dgn'}`, urgent: days >= nudgeDays };
  }
  const days = Math.round((parseDateOnly(r.event_date).getTime() - new Date().setHours(0, 0, 0, 0)) / MS_PER_DAY);
  if (days > 0) return { text: `over ${days} ${days === 1 ? 'dag' : 'dgn'}`, urgent: days <= 2 };
  if (days === 0) return { text: 'vandaag', urgent: true };
  return null;
}

export function Requests() {
  const [requests, setRequests] = useState<QuoteRequest[]>([]);
  const [packageNames, setPackageNames] = useState<Record<string, string>>({});
  const [period, setPeriod] = useState<PeriodFilter>('komend');
  const [status, setStatus] = useState<StatusFilter>('alle');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [reqRes, pkgRes] = await Promise.all([
        supabase.from('quote_requests').select('*').order('event_date', { ascending: true }),
        supabase.from('service_packages').select('id, package_name'),
      ]);
      if (reqRes.error) { console.error('Failed to load requests', reqRes.error); setLoading(false); return; }
      setRequests(reqRes.data ?? []);
      setPackageNames(Object.fromEntries((pkgRes.data ?? []).map((p) => [p.id, p.package_name])));
      setLoading(false);
    }
    load();
  }, []);

  const { visible, periodCounts, statusCounts } = useMemo(() => {
    const now = new Date();
    const today = toDateOnly(now);
    const weekEnd = toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
    const monthEnd = toDateOnly(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30));

    const inPeriod = (r: QuoteRequest, p: PeriodFilter) => {
      if (p === 'archief') return isArchived(r, today);
      if (isArchived(r, today)) return false;
      if (p === 'week') return r.event_date <= weekEnd;
      if (p === 'maand') return r.event_date <= monthEnd;
      return true;
    };
    const inStatus = (r: QuoteRequest, s: StatusFilter) => s === 'alle' || normalizeStatus(r.status) === s;

    // Each facet counts within the other's selection, so a number never
    // promises rows that the current filter would hide.
    const periodCounts = Object.fromEntries(
      PERIODS.map((p) => [p.id, requests.filter((r) => inPeriod(r, p.id) && inStatus(r, status)).length]),
    ) as Record<PeriodFilter, number>;

    const statusCounts: Record<string, number> = { alle: 0 };
    for (const s of PIPELINE) statusCounts[s] = 0;
    for (const r of requests) {
      if (!inPeriod(r, period)) continue;
      statusCounts.alle += 1;
      const s = normalizeStatus(r.status);
      if (s in statusCounts) statusCounts[s] += 1;
    }

    let rows = requests.filter((r) => inPeriod(r, period) && inStatus(r, status));
    // Archive reads newest first; work ahead reads soonest first.
    if (period === 'archief') rows = [...rows].sort((a, b) => b.event_date.localeCompare(a.event_date));

    const q = query.trim().toLowerCase();
    if (q) {
      rows = rows.filter((r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.event_city.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q),
      );
    }
    return { visible: rows, periodCounts, statusCounts };
  }, [requests, period, status, query]);

  return (
    <AdminLayout title="Aanvragen">
      <div className="mb-6 flex flex-col gap-3">
        {/* Row 1: which stretch of time */}
        <div className={SEGMENT_GROUP_SCROLL} role="tablist" aria-label="Filter op periode">
          {PERIODS.map((p) => (
            <FilterTab key={p.id} active={period === p.id} label={p.label} count={periodCounts[p.id]} onClick={() => setPeriod(p.id)} />
          ))}
        </div>

        {/* Row 2: where in the pipeline, plus search */}
        <div className="flex flex-wrap items-center gap-3">
          <div className={SEGMENT_GROUP_SCROLL} role="tablist" aria-label="Filter op status">
            <FilterTab active={status === 'alle'} label="Alle" count={statusCounts.alle} onClick={() => setStatus('alle')} />
            {PIPELINE.map((s) => (
              <FilterTab key={s} active={status === s} label={STATUS_LABELS[s]} count={statusCounts[s]} onClick={() => setStatus(s)} />
            ))}
          </div>
          {/* Full width until the tab rows stop wrapping; a search box floating
              beside a wrapped row reads as a stray control. */}
          <label className="relative w-full lg:ml-auto lg:w-auto lg:min-w-[16rem] lg:max-w-xs lg:flex-1">
            <span className="sr-only">Zoek op naam, plaats of e-mail</span>
            <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek naam, plaats, e-mail"
              className="h-11 w-full rounded-lg border border-line-strong bg-surface-elevated pl-9 pr-3 text-[0.9375rem] text-white placeholder:text-muted transition-colors hover:border-white/20 focus:border-gold/50 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
            />
          </label>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={5} />
      ) : visible.length === 0 ? (
        <EmptyState icon={requests.length === 0 ? IconInbox : IconSearch}>
          {requests.length === 0
            ? 'Nog geen aanvragen. Nieuwe aanvragen van de offerte-wizard en het workshopformulier verschijnen hier vanzelf.'
            : 'Niets gevonden binnen dit filter.'}
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface-elevated shadow-panel">
          {/* Column header, desktop only */}
          <div className="hidden gap-4 border-b border-line px-5 py-3 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted lg:grid lg:grid-cols-[minmax(0,2.4fr)_1.2fr_1fr_0.5fr_0.9fr_1.2fr_1fr]">
            <span>Klant</span><span>Datum</span><span>Plaats</span>
            <span className="text-right">Gasten</span><span className="text-right">Bedrag</span>
            <span>Status</span><span>Termijn</span>
          </div>
          <ul>
            {visible.map((r) => {
              const t = termijn(r, 3);
              return (
                <li key={r.id} className="border-b border-line last:border-b-0">
                  <Link
                    to={`/aanvragen/${r.id}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-4 transition-colors duration-150 hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-light lg:grid-cols-[minmax(0,2.4fr)_1.2fr_1fr_0.5fr_0.9fr_1.2fr_1fr]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-white">{r.full_name}</span>
                      <span className="block truncate text-sm text-muted">
                        {r.event_type}
                        <span className="lg:hidden"> · {formatDateNL(r.event_date)} · {r.event_city}</span>
                        <span className="hidden lg:inline"> · {packageNames[r.package_id] ?? 'Onbekend pakket'}</span>
                      </span>
                    </span>
                    <span className="hidden text-[0.9375rem] text-white/85 lg:block">{formatDateNL(r.event_date)}</span>
                    <span className="hidden truncate text-[0.9375rem] text-white/85 lg:block">{r.event_city}</span>
                    <span className="hidden text-right text-[0.9375rem] text-white/85 lg:block">{r.guest_count}</span>
                    <span className="hidden text-right text-[0.9375rem] font-medium text-white lg:block">{formatEuro(r.estimated_total)}</span>
                    <span className="row-start-1 col-start-2 justify-self-end lg:row-auto lg:col-auto lg:justify-self-start"><Badge status={r.status} /></span>
                    <span className={`col-start-2 row-start-2 justify-self-end text-sm lg:col-auto lg:row-auto lg:justify-self-start ${t?.urgent ? 'font-medium text-danger' : 'text-muted'}`}>
                      {t?.text ?? '—'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </AdminLayout>
  );
}

function FilterTab({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`shrink-0 ${segmentClass(active)}`}
    >
      {label}
      <span className={segmentCountClass(active)}>{count}</span>
    </button>
  );
}
