import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { AdminLayout } from '../layout/AdminLayout';
import { SkeletonBlock, SkeletonRows } from '../components/Skeleton';
import { IconCalendar, IconCheck, IconChevronRight } from '../components/icons';
import { EmptyState } from '../components/EmptyState';
import { formatEuro, parseDateOnly, toDateOnly } from '../../shared/lib/format';
import {
  attentionSignals, daysUntil, isUpcoming, normalizeStatus,
  type AttentionSignal, type SignalPackingList,
} from '../../shared/lib/workflow';
import type { PackingList, Quote, QuoteRequest } from '../../shared/types/db';

interface DashData {
  requests: QuoteRequest[];
  quotes: Pick<Quote, 'request_id' | 'status' | 'total_incl' | 'valid_until' | 'accepted_at'>[];
  lists: Pick<PackingList, 'id' | 'request_id' | 'generated_at'>[];
  itemCounts: Map<string, { total: number; checked: number }>;
  nudgeNew: number;
}

const SIGNAL_KIND_LABEL: Record<AttentionSignal['kind'], string> = {
  packing_missing: 'Paklijst',
  packing_stale: 'Paklijst',
  unanswered: 'Onbeantwoord',
};

/** How far the overview looks ahead. A month of work fits on one screen. */
const HORIZON_DAYS = 30;

interface JobEntry {
  request: QuoteRequest;
  until: number;
  packing: { total: number; checked: number } | null;
}

export function Overview() {
  const [data, setData] = useState<DashData | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const [reqRes, quoteRes, listRes, setRes] = await Promise.all([
        supabase.from('quote_requests').select('*'),
        supabase.from('quotes').select('request_id, status, total_incl, valid_until, accepted_at'),
        supabase.from('packing_lists').select('id, request_id, generated_at'),
        supabase.from('service_settings').select('nudge_new_days').limit(1).maybeSingle(),
      ]);
      if (!alive) return;

      // Pre-migration these tables are absent; empty arrays keep the board honest.
      const lists = listRes.error ? [] : (listRes.data ?? []);
      const itemCounts = new Map<string, { total: number; checked: number }>();
      if (lists.length) {
        const { data: items } = await supabase
          .from('packing_list_items').select('list_id, is_checked').in('list_id', lists.map((l) => l.id));
        const byList = new Map<string, { total: number; checked: number }>();
        for (const item of items ?? []) {
          const entry = byList.get(item.list_id) ?? { total: 0, checked: 0 };
          entry.total += 1;
          if (item.is_checked) entry.checked += 1;
          byList.set(item.list_id, entry);
        }
        for (const l of lists) itemCounts.set(l.request_id, byList.get(l.id) ?? { total: 0, checked: 0 });
      }
      if (!alive) return;

      setData({
        requests: reqRes.data ?? [],
        quotes: quoteRes.error ? [] : (quoteRes.data ?? []),
        lists,
        itemCounts,
        nudgeNew: setRes.data?.nudge_new_days ?? 3,
      });
    }
    load().catch((err) => console.error('Failed to load overview', err));
    return () => { alive = false; };
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    const today = toDateOnly(now);
    const monthStart = toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1));
    const monthEnd = toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    const yearStart = toDateOnly(new Date(now.getFullYear(), 0, 1));
    const yearEnd = toDateOnly(new Date(now.getFullYear(), 11, 31));

    // Revenue comes from accepted quotes, never from wizard estimates.
    const accepted = data.quotes
      .filter((q) => q.status === 'accepted' && q.accepted_at)
      .map((q) => ({ on: q.accepted_at!.slice(0, 10), total: q.total_incl }));
    const revenueMonth = accepted.filter((q) => q.on >= monthStart && q.on <= monthEnd).reduce((s, q) => s + q.total, 0);
    const revenueYear = accepted.filter((q) => q.on >= yearStart && q.on <= yearEnd).reduce((s, q) => s + q.total, 0);

    // Jobs are counted by the day they happen, whatever the quote did.
    const live = data.requests.filter((r) => !['declined', 'cancelled'].includes(normalizeStatus(r.status)));
    const jobsMonth = live.filter((r) => r.event_date >= monthStart && r.event_date <= monthEnd).length;
    const jobsYear = live.filter((r) => r.event_date >= yearStart && r.event_date <= yearEnd).length;

    const openQuotes = data.quotes.filter((q) => q.status === 'sent' && q.valid_until >= today);
    const openQuoteValue = openQuotes.reduce((s, q) => s + q.total_incl, 0);
    const newCount = data.requests.filter((r) => normalizeStatus(r.status) === 'new').length;

    const signals = attentionSignals(
      data.requests,
      data.lists as SignalPackingList[],
      { nudge_new_days: data.nudgeNew },
      now,
    );

    const jobs: JobEntry[] = data.requests
      .filter((r) => isUpcoming(r, today))
      .map((r) => ({ request: r, until: daysUntil(r.event_date, now), packing: data.itemCounts.get(r.id) ?? null }))
      .filter((j) => j.until <= HORIZON_DAYS)
      .sort((a, b) => a.request.event_date.localeCompare(b.request.event_date));

    return { revenueMonth, revenueYear, jobsMonth, jobsYear, openQuotes: openQuotes.length, openQuoteValue, newCount, signals, jobs };
  }, [data]);

  return (
    <AdminLayout title="Overzicht">
      {!view ? (
        <div className="flex flex-col gap-8">
          <SkeletonRows rows={3} height="h-20" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-28" />)}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {/* What has to happen, soonest first */}
          <section aria-labelledby="komende-klussen">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 id="komende-klussen" className="text-lg font-semibold tracking-[-0.01em]">Komende klussen</h2>
              <Link
                to="/agenda"
                className="rounded text-sm text-muted underline-offset-4 transition-colors duration-200 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2"
              >
                Hele agenda
              </Link>
            </div>
            {view.jobs.length === 0 ? (
              <EmptyState icon={IconCalendar}>
                Geen klussen de komende maand. Een aanvraag met een datum in de toekomst verschijnt hier
                vanzelf, met de stand van zijn paklijst erbij.
              </EmptyState>
            ) : (
              <JobList jobs={view.jobs} />
            )}
          </section>

          {/* Loose ends */}
          <section aria-labelledby="vraagt-aandacht">
            <h2 id="vraagt-aandacht" className="mb-3 text-lg font-semibold tracking-[-0.01em]">
              Vraagt aandacht {view.signals.length > 0 && <span className="font-normal text-muted">({view.signals.length})</span>}
            </h2>
            {view.signals.length === 0 ? (
              <EmptyState icon={IconCheck} tone="ok">
                Niets blijven liggen. Je hebt de aanvragen beantwoord en elke klus van komende week heeft zijn paklijst.
              </EmptyState>
            ) : (
              <ul className="overflow-hidden rounded-xl border border-line bg-surface-elevated shadow-panel">
                {view.signals.map((s) => (
                  <li key={`${s.kind}-${s.requestId}`} className="border-b border-line last:border-b-0">
                    <Link
                      to={s.href}
                      className="flex items-center gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-light"
                    >
                      <span className={`hidden w-28 shrink-0 rounded-full border px-2 py-0.5 text-center text-[0.6875rem] font-medium uppercase tracking-wide sm:block ${
                        s.kind === 'packing_missing' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-gold/30 bg-gold/10 text-gold-light'
                      }`}>
                        {SIGNAL_KIND_LABEL[s.kind]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] font-medium text-white">{s.title}</span>
                        <span className={`block truncate text-sm ${s.kind === 'packing_missing' ? 'text-danger' : 'text-muted'}`}>{s.detail}</span>
                      </span>
                      <IconChevronRight size={16} className="shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* The numbers, once the work is in view */}
          <section aria-label="Kerncijfers" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Deze maand" primary={formatEuro(view.revenueMonth)} secondary={`${view.jobsMonth} ${view.jobsMonth === 1 ? 'klus' : 'klussen'}`} />
            <Stat label="Dit jaar" primary={formatEuro(view.revenueYear)} secondary={`${view.jobsYear} ${view.jobsYear === 1 ? 'klus' : 'klussen'}`} />
            <Stat label="Openstaande offertes" primary={formatEuro(view.openQuoteValue)} secondary={`${view.openQuotes} ${view.openQuotes === 1 ? 'offerte' : 'offertes'}`} />
            <Stat label="Nieuwe aanvragen" primary={String(view.newCount)} secondary="nog niet bekeken" link="/aanvragen" />
          </section>
        </div>
      )}
    </AdminLayout>
  );
}

function Stat({ label, primary, secondary, link }: { label: string; primary: string; secondary: string; link?: string }) {
  const inner = (
    <>
      <div className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">{label}</div>
      <div className="mt-auto pt-3 text-[1.75rem] font-semibold leading-none text-white">{primary}</div>
      <div className="mt-1.5 text-sm text-muted">{secondary}</div>
    </>
  );
  const cls = 'flex min-h-[6.5rem] flex-col rounded-xl border border-line bg-surface-elevated p-5 shadow-panel';
  if (link) {
    return (
      <Link
        to={link}
        className={`${cls} transition-[border-color,box-shadow] duration-200 hover:border-gold/40 hover:shadow-panel-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-light focus-visible:outline-offset-2`}
      >
        {inner}
      </Link>
    );
  }
  return <div className={cls}>{inner}</div>;
}

const WEEKDAY = new Intl.DateTimeFormat('nl-NL', { weekday: 'short' });

/** Three buckets, so a glance separates "load the van tonight" from "later". */
function bucketOf(until: number): string {
  if (until <= 0) return 'Vandaag';
  if (until <= 7) return 'Deze week';
  return 'Later deze maand';
}

function JobList({ jobs }: { jobs: JobEntry[] }) {
  let lastBucket = '';
  return (
    <ul className="overflow-hidden rounded-xl border border-line bg-surface-elevated shadow-panel">
      {jobs.map((job) => {
        const bucket = bucketOf(job.until);
        const showHeader = bucket !== lastBucket;
        lastBucket = bucket;
        return (
          <li key={job.request.id} className="border-b border-line last:border-b-0">
            {showHeader && (
              <h3 className="border-b border-line bg-white/[0.02] px-5 py-2 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                {bucket}
              </h3>
            )}
            <Link
              to={`/aanvragen/${job.request.id}`}
              className="flex items-center gap-4 px-5 py-3.5 transition-colors duration-150 hover:bg-white/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold-light"
            >
              <span className="w-12 shrink-0 text-center">
                <span className="block text-xs uppercase text-muted">{WEEKDAY.format(parseDateOnly(job.request.event_date))}</span>
                <span className="block text-[1.0625rem] font-semibold leading-tight text-gold-light">{parseDateOnly(job.request.event_date).getDate()}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-medium text-white">{job.request.full_name}</span>
                <span className="block truncate text-sm text-muted">
                  {job.request.event_city} · {job.request.guest_count} gasten{job.request.event_time ? ` · ${job.request.event_time.slice(0, 5)} uur` : ''}
                </span>
              </span>
              <PackingChip packing={job.packing} />
              <IconChevronRight size={16} className="shrink-0 text-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Whether the crate is ready. The word is dropped on a phone, where the
 *  fraction alone still tells you what you came to find out. */
function PackingChip({ packing }: { packing: { total: number; checked: number } | null }) {
  const base = 'shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium';
  if (!packing) {
    return (
      <span className={`${base} border-danger/30 bg-danger/10 text-danger`}>
        Geen <span className="hidden sm:inline">paklijst</span><span className="sm:hidden">lijst</span>
      </span>
    );
  }
  if (packing.total > 0 && packing.checked === packing.total) {
    return <span className={`${base} border-ok/40 bg-ok/20 text-ok`}>Ingepakt</span>;
  }
  return (
    <span className={`${base} border-gold/30 bg-gold/15 text-gold-light`}>
      {packing.checked}/{packing.total}<span className="hidden sm:inline"> ingepakt</span>
    </span>
  );
}
