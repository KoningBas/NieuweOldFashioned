// Finding the right customer: search, one row of phases, and the rest of the
// filters behind one button. The whole choice lives in the address, so going
// back from a request returns to the same list.

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { IconInbox, IconSearch, IconSliders, IconX } from '../components/icons';
import { AdminLayout } from '../layout/AdminLayout';
import {
  countPhases, countStatuses, FILTER_STATUSES, PHASE_LABELS, PHASES, periodLabel, readFilter, selectRequests, term,
  withPhase, withStatus, writeFilter, type Period, type RequestFilter, type Term,
} from '../lib/requestFilter';
import { unwrap, useLoad } from '../lib/useLoad';
import { useMedia } from '../lib/useMedia';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { List, ListRow } from '../ui/List';
import { SearchField } from '../ui/SearchField';
import { Segmented } from '../ui/Segmented';
import { SelectField } from '../ui/SelectField';
import { Sheet } from '../ui/Sheet';
import { SkeletonList } from '../ui/Skeleton';
import { StatusBadge } from '../ui/StatusBadge';
import { formatDateNL, formatEuro } from '../../shared/lib/format';
import { STATUS_LABELS, type CanonicalStatus } from '../../shared/lib/workflow';
import type { Quote, QuoteRequest } from '../../shared/types/db';

interface Loaded {
  requests: QuoteRequest[];
  packageNames: Map<string, string>;
  /** When the newest quote went out, per request. */
  sentAt: Map<string, string>;
  nudge: { nudge_new_days: number; nudge_quote_days: number };
}

async function load(): Promise<Loaded> {
  const [requestRes, packageRes, quoteRes, settingsRes] = await Promise.all([
    supabase.from('quote_requests').select('*').order('event_date'),
    supabase.from('service_packages').select('id, package_name'),
    supabase.from('quotes').select('request_id, sent_at').eq('status', 'sent').not('sent_at', 'is', null).order('sent_at'),
    supabase.from('service_settings').select('nudge_new_days, nudge_quote_days').limit(1).maybeSingle(),
  ]);
  const sent: Pick<Quote, 'request_id' | 'sent_at'>[] = unwrap(quoteRes) ?? [];
  return {
    requests: unwrap(requestRes) ?? [],
    packageNames: new Map((unwrap(packageRes) ?? []).map((p) => [p.id, p.package_name])),
    // Oldest first, so the newest one stays.
    sentAt: new Map(sent.map((q) => [q.request_id, q.sent_at!])),
    nudge: unwrap(settingsRes) ?? { nudge_new_days: 3, nudge_quote_days: 7 },
  };
}

/** What the address says right now. The router's copy can lag behind fast
 *  typing. */
const currentQuery = () => new URLSearchParams(window.location.search).get('q') ?? '';

function useFilter() {
  const [params, setParams] = useSearchParams();
  const fromAddress = useMemo(() => readFilter(params), [params]);
  const [query, setQuery] = useState(fromAddress.query);

  // The address changed without typing: a link, or back and forward.
  useEffect(() => {
    if (fromAddress.query === currentQuery()) setQuery(fromAddress.query);
  }, [fromAddress]);

  const filter = useMemo(() => ({ ...fromAddress, query }), [fromAddress, query]);
  function setFilter(next: RequestFilter) {
    setQuery(next.query);
    setParams(writeFilter(next), { replace: true });
  }
  return [filter, setFilter] as const;
}

const countLabel = (n: number) => `${n} ${n === 1 ? 'aanvraag' : 'aanvragen'}`;

/** "za 26 dec"; the year only when it is another one. */
function eventDate(date: string, now: Date): string {
  return formatDateNL(date).replace(` ${now.getFullYear()}`, '').replace(/ /g, '\u00a0');
}

export function Requests() {
  const { data, error, loading, reload } = useLoad(load, []);
  const [filter, setFilter] = useFilter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const wide = useMedia('(min-width: 1280px)');

  const view = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    return {
      now,
      rows: selectRequests(data.requests, filter, now),
      phases: countPhases(data.requests, filter, now),
      statuses: countStatuses(data.requests, filter, now),
    };
  }, [data, filter]);

  const extra = [
    filter.period && {
      label: periodLabel(filter.period, filter.phase),
      clear: () => setFilter({ ...filter, period: null }),
    },
    filter.status && {
      label: STATUS_LABELS[filter.status],
      clear: () => setFilter({ ...filter, status: null }),
    },
  ].filter((entry) => entry !== null);
  const clearAll = () => setFilter({ ...filter, period: null, status: null, query: '' });

  return (
    <AdminLayout title="Aanvragen">
      {error && !view ? (
        <ErrorState title="Aanvragen laden lukt niet" onRetry={() => void reload()} busy={loading} />
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-3">
            <div className="flex gap-3 lg:max-w-xl">
              <SearchField
                label="Zoek op naam, plaats of e-mail"
                placeholder="Naam of plaats"
                value={filter.query}
                onChange={(query) => setFilter({ ...filter, query })}
                className="min-w-0 flex-1"
              />
              <Button
                compact
                icon={IconSliders}
                aria-haspopup="dialog"
                title="Filter op datum en status"
                className={extra.length > 0 ? 'bg-gold/15 text-gold-light' : ''}
                onClick={() => setFiltersOpen(true)}
              >
                Filter
                {extra.length > 0 && <> {extra.length}<span className="sr-only"> actief</span></>}
              </Button>
            </div>
            <Segmented
              label="Fase"
              stacked
              className="sm:self-start"
              value={filter.phase}
              onChange={(phase) => setFilter(withPhase(filter, phase))}
              options={PHASES.map((phase) => ({ value: phase, label: PHASE_LABELS[phase], count: view?.phases[phase] ?? 0 }))}
            />
            {extra.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {extra.map((entry) => (
                  <button
                    key={entry.label}
                    type="button"
                    onClick={entry.clear}
                    className="inline-flex min-h-11 items-center gap-2 rounded-field bg-gold/15 pl-3 pr-2 text-small font-medium text-gold-light transition-colors duration-fast hover:bg-gold/25"
                  >
                    <span className="sr-only">Filter wissen: </span>{entry.label}<IconX size={16} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <p role="status" className="sr-only">{view ? `${countLabel(view.rows.length)} in deze lijst` : ''}</p>
          {!view || !data ? <SkeletonList rows={6} />
            : view.rows.length === 0 ? (
              <NothingHere filter={filter} total={data.requests.length} phases={view.phases} setFilter={setFilter} clearAll={clearAll} />
            ) : wide ? <RequestTable rows={view.rows} data={data} now={view.now} />
            : <RequestList rows={view.rows} data={data} now={view.now} />}

          <Sheet
            open={filtersOpen}
            title="Filter"
            onClose={() => setFiltersOpen(false)}
            footer={(
              <>
                <Button
                  variant="quiet"
                  className="mr-auto"
                  disabled={extra.length === 0}
                  onClick={() => setFilter({ ...filter, period: null, status: null })}
                >
                  Filters wissen
                </Button>
                <Button variant="primary" onClick={() => setFiltersOpen(false)}>
                  {view ? `Toon ${countLabel(view.rows.length)}` : 'Sluiten'}
                </Button>
              </>
            )}
          >
            <div className="flex flex-col gap-6">
              <div>
                <p aria-hidden="true" className="mb-1.5 text-small font-medium text-prose">Datum van het feest</p>
                <Segmented
                  label="Datum van het feest"
                  value={filter.period ?? 'elke'}
                  onChange={(value) => setFilter({ ...filter, period: value === 'elke' ? null : (value as Period) })}
                  options={[
                    { value: 'elke', label: 'Alles' },
                    { value: 'week', label: periodLabel('week', filter.phase) },
                    { value: 'maand', label: periodLabel('maand', filter.phase) },
                  ]}
                />
              </div>
              <SelectField
                data-demo-free
                label="Status"
                value={filter.status ?? ''}
                onChange={(value) => setFilter(withStatus(filter, value === '' ? null : (value as CanonicalStatus)))}
                options={[
                  { value: '', label: 'Elke status' },
                  ...FILTER_STATUSES.map((status) => ({
                    value: status, label: `${STATUS_LABELS[status]} (${view?.statuses[status] ?? 0})`,
                  })),
                ]}
              />
            </div>
          </Sheet>
        </>
      )}
    </AdminLayout>
  );
}

function NothingHere({ filter, total, phases, setFilter, clearAll }: {
  filter: RequestFilter;
  total: number;
  phases: Record<string, number>;
  setFilter: (next: RequestFilter) => void;
  clearAll: () => void;
}) {
  if (total === 0) {
    return (
      <EmptyState title="Nog geen aanvragen" icon={IconInbox}>
        Vraagt iemand op de website een offerte of workshop aan, dan staat die hier vanzelf.
      </EmptyState>
    );
  }
  const narrowed = Boolean(filter.query.trim() || filter.period || filter.status);
  if (narrowed) {
    const elsewhere = phases.alles;
    return (
      <EmptyState
        title={filter.query.trim() ? `Niets gevonden voor “${filter.query.trim()}”` : 'Niets gevonden met dit filter'}
        icon={IconSearch}
        action={(
          <div className="flex flex-wrap gap-3">
            {elsewhere > 0 && <Button onClick={() => setFilter(withPhase(filter, 'alles'))}>Toon {elsewhere} in Alles</Button>}
            <Button variant={elsewhere > 0 ? 'quiet' : 'secondary'} onClick={clearAll}>Zoekterm en filters wissen</Button>
          </div>
        )}
      >
        {elsewhere > 0 ? `In ${PHASE_LABELS[filter.phase]} staat niets, in een andere fase wel.` : 'Controleer de spelling of maak de zoekterm korter.'}
      </EmptyState>
    );
  }
  const about = {
    open: ['Geen open aanvragen', 'Elke aanvraag heeft een offerte of een antwoord.'],
    offerte: ['Geen offertes bij klanten', 'Verstuur je een offerte, dan staat de aanvraag hier tot de klant antwoordt.'],
    geboekt: ['Geen geboekte klussen', 'Gaat een klant akkoord met de offerte, dan staat de klus hier.'],
    archief: ['Het archief is leeg', 'Klussen verhuizen hierheen als de datum voorbij is of als ze niet doorgaan.'],
    alles: ['Nog geen aanvragen', ''],
  }[filter.phase];
  return (
    <EmptyState title={about[0]} icon={IconInbox} action={<Button onClick={() => setFilter(withPhase(filter, 'alles'))}>Bekijk alle aanvragen</Button>}>
      {about[1]}
    </EmptyState>
  );
}

interface RowsProps {
  rows: QuoteRequest[];
  data: Loaded;
  now: Date;
}

/** Tells the request screen that going back leads to this very list. */
const FROM_LIST = { fromList: true };

function TermText({ term: t }: { term: Term | null }) {
  if (!t) return null;
  return <span className={t.urgent ? 'font-medium text-danger' : 'text-prose'}>{t.text}</span>;
}

function RequestList({ rows, data, now }: RowsProps) {
  return (
    <List label="Aanvragen">
      {rows.map((r) => {
        const t = term(r, data.sentAt.get(r.id), data.nudge, now);
        const status = (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small md:justify-end">
            <StatusBadge status={r.status} /><TermText term={t} />
          </span>
        );
        return (
          <ListRow
            key={r.id}
            to={`/aanvragen/${r.id}`}
            state={FROM_LIST}
            title={r.full_name}
            meta={(
              <>
                <Facts items={[r.event_type, eventDate(r.event_date, now), r.event_city]} />
                {/* Always on its own line on a phone, so rows look alike. */}
                <span className="mt-2 block md:hidden">{status}</span>
              </>
            )}
            trailing={<span className="hidden md:block">{status}</span>}
          />
        );
      })}
    </List>
  );
}

const COLUMNS = 'grid grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_3.75rem_7rem_9rem_9rem] items-center gap-x-4 px-4';

/** Explicit roles, because `display: grid` takes them from a real table. */
function RequestTable({ rows, data, now }: RowsProps) {
  return (
    <div role="table" aria-label="Aanvragen" aria-rowcount={rows.length + 1} className="rounded-card border border-line bg-surface-elevated">
      <div role="row" className={`${COLUMNS} border-b border-line py-3 text-small font-medium text-prose`}>
        <span role="columnheader">Klant</span>
        <span role="columnheader">Datum en plaats</span>
        <span role="columnheader" className="text-right">Gasten</span>
        <span role="columnheader" className="pr-6 text-right">Geschat</span>
        <span role="columnheader">Status</span>
        <span role="columnheader">Termijn</span>
      </div>
      {rows.map((r) => (
        <div
          key={r.id}
          role="row"
          className={`${COLUMNS} relative border-b border-line py-3 text-body transition-colors duration-fast last:rounded-b-card last:border-b-0 hover:bg-surface-raised`}
        >
          <span role="cell" className="min-w-0 break-words">
            <Link
              to={`/aanvragen/${r.id}`}
              state={FROM_LIST}
              className="font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-field focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-gold-light"
            >
              {r.full_name}
            </Link>
            <span className="block text-small text-muted">
              <Facts items={[r.event_type, data.packageNames.get(r.package_id) ?? 'Onbekend pakket']} />
            </span>
          </span>
          <span role="cell" className="min-w-0 break-words text-ink">
            {eventDate(r.event_date, now)}
            <span className="block text-small text-muted">{r.event_city}</span>
          </span>
          <span role="cell" className="text-right text-ink">{r.guest_count}</span>
          <span role="cell" className="whitespace-nowrap pr-6 text-right text-ink">{formatEuro(r.estimated_total)}</span>
          <span role="cell"><StatusBadge status={r.status} /></span>
          <span role="cell" className="text-small"><TermText term={term(r, data.sentAt.get(r.id), data.nudge, now)} /></span>
        </div>
      ))}
    </div>
  );
}
