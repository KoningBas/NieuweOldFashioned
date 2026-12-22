// The first screen: what has to happen now, with the button that does it. Then
// the jobs ahead, then the figures.

import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../shared/lib/supabase';
import { IconCheck, IconMail, IconPhone } from '../components/icons';
import { PackingProgress } from '../components/PackingProgress';
import { AdminLayout } from '../layout/AdminLayout';
import { generatePackingList } from '../lib/generatePacking';
import {
  countItems, figures, groupByWhen, upcomingJobs, waitingRequests, type Figures, type Progress,
} from '../lib/today';
import { unwrap, useLoad } from '../lib/useLoad';
import { Button } from '../ui/Button';
import { DateBlock } from '../ui/DateBlock';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { List, ListRow } from '../ui/List';
import { Skeleton, SkeletonList } from '../ui/Skeleton';
import { useToast } from '../ui/Toast';
import { formatEuro, keepUnits } from '../../shared/lib/format';
import { attentionSignals, normalizeStatus, type AttentionSignal, type CanonicalStatus } from '../../shared/lib/workflow';
import type { PackingList, Quote, QuoteRequest } from '../../shared/types/db';

/** Has a date, but could still fall through. */
const LEADS: CanonicalStatus[] = ['new', 'reviewed', 'quoted'];

const HEADING_ID = 'eerst-dit';

interface Loaded {
  requests: QuoteRequest[];
  quotes: Pick<Quote, 'request_id' | 'status' | 'total_incl' | 'valid_until' | 'accepted_at' | 'sent_at'>[];
  lists: Pick<PackingList, 'id' | 'request_id' | 'generated_at'>[];
  /** Per request, for the jobs on this screen. */
  packing: Map<string, Progress>;
  nudge: { nudge_new_days: number; nudge_quote_days: number };
}

async function load(): Promise<Loaded> {
  const [requestRes, quoteRes, listRes, settingsRes] = await Promise.all([
    supabase.from('quote_requests').select('*'),
    supabase.from('quotes').select('request_id, status, total_incl, valid_until, accepted_at, sent_at'),
    supabase.from('packing_lists').select('id, request_id, generated_at'),
    supabase.from('service_settings').select('nudge_new_days, nudge_quote_days').limit(1).maybeSingle(),
  ]);
  const requests: Loaded['requests'] = unwrap(requestRes) ?? [];
  const lists: Loaded['lists'] = unwrap(listRes) ?? [];

  // Lines only for the jobs shown: counting all of them would hit the
  // thousand-row limit of the database API after a season.
  const ahead = new Set(upcomingJobs(requests, new Date()).map((r) => r.id));
  const shown = lists.filter((l) => ahead.has(l.request_id));
  const counts = shown.length
    ? countItems(unwrap(await supabase
      .from('packing_list_items').select('list_id, is_checked').in('list_id', shown.map((l) => l.id))) ?? [])
    : new Map<string, Progress>();

  return {
    requests,
    lists,
    quotes: unwrap(quoteRes) ?? [],
    packing: new Map(shown.map((l) => [l.request_id, counts.get(l.id) ?? { total: 0, checked: 0 }])),
    nudge: unwrap(settingsRes) ?? { nudge_new_days: 3, nudge_quote_days: 7 },
  };
}

export function Today() {
  const { data, error, loading, reload } = useLoad(load, []);

  const view = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    return {
      signals: attentionSignals(data.requests, data.lists, data.quotes, data.nudge, now),
      groups: groupByWhen(upcomingJobs(data.requests, now), now),
      waiting: waitingRequests(data.requests),
      figures: figures(data.requests, data.quotes, now),
      requests: new Map(data.requests.map((r) => [r.id, r])),
    };
  }, [data]);

  return (
    <AdminLayout title="Vandaag">
      {error && !view ? (
        <ErrorState title="Vandaag laden lukt niet" onRetry={() => void reload()} busy={loading} />
      ) : (
        <div className="grid gap-8 xl:grid-cols-3 xl:gap-12">
          <div className="flex min-w-0 flex-col gap-8 xl:col-span-2">
            <section aria-labelledby={HEADING_ID}>
              <h2 id={HEADING_ID} tabIndex={-1} className="mb-3 text-title outline-none">Eerst dit</h2>
              {!view ? <SkeletonList rows={3} />
                : view.signals.length === 0 ? (
                  <NothingFirst waiting={view.waiting} nudgeDays={data!.nudge.nudge_new_days} />
                ) : (
                  <List>
                    {view.signals.map((signal, i) => (
                      <SignalRow
                        key={`${signal.kind}-${signal.requestId}`}
                        signal={signal}
                        request={view.requests.get(signal.requestId)!}
                        first={i === 0}
                        onSolved={reload}
                      />
                    ))}
                  </List>
                )}
            </section>

            <section aria-labelledby="komende-klussen">
              <div className="mb-1 flex min-h-11 items-center justify-between gap-4">
                <h2 id="komende-klussen" className="text-title">Komende klussen</h2>
                <Button variant="quiet" to="/agenda" className="-mr-4">Naar de agenda</Button>
              </div>
              {!view ? <SkeletonList rows={4} />
                : view.groups.length === 0 ? (
                  <EmptyState
                    title="Geen klussen in de komende 30 dagen"
                    action={<Button to="/aanvragen">Naar aanvragen</Button>}
                  >
                    Een aanvraag met een datum in die periode staat hier vanzelf.
                  </EmptyState>
                ) : (
                  <div className="flex flex-col gap-6">
                    {view.groups.map((group) => (
                      <div key={group.label}>
                        <h3 className="mb-2 text-small font-medium text-prose">{group.label}</h3>
                        <List>
                          {group.jobs.map((job) => <JobRow key={job.id} job={job} packing={data!.packing.get(job.id) ?? null} />)}
                        </List>
                      </div>
                    ))}
                  </div>
                )}
            </section>
          </div>

          <section aria-labelledby="cijfers">
            <h2 id="cijfers" className="text-title">Cijfers</h2>
            {view ? <FigureList figures={view.figures} /> : <FigureSkeleton />}
          </section>
        </div>
      )}
    </AdminLayout>
  );
}

/** Nothing overdue is not the same as nothing to answer. */
function NothingFirst({ waiting, nudgeDays }: { waiting: number; nudgeDays: number }) {
  if (waiting === 0) {
    return (
      <EmptyState title="Je bent bij" icon={IconCheck}>
        Elke aanvraag heeft antwoord en de klussen van komende week hebben een paklijst.
      </EmptyState>
    );
  }
  const one = waiting === 1;
  return (
    <EmptyState title="Niets dat haast heeft" icon={IconCheck} action={<Button to="/aanvragen">Naar aanvragen</Button>}>
      {one ? 'Eén aanvraag wacht' : `${waiting} aanvragen wachten`} nog op antwoord.
      {' '}Na {nudgeDays} {nudgeDays === 1 ? 'dag' : 'dagen'} komt {one ? 'die' : 'een aanvraag'} hier te staan.
    </EmptyState>
  );
}

function SignalRow({ signal, request, first, onSolved }: {
  signal: AttentionSignal;
  request: QuoteRequest;
  /** Gold marks where to start. */
  first: boolean;
  onSolved: () => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const variant = first ? 'primary' : 'secondary';

  async function makeList() {
    setBusy(true);
    try {
      await generatePackingList(request, null);
      toast.success(`Paklijst voor ${request.full_name} gemaakt`);
      await onSolved();
      // The row and its button are gone; keep the keyboard in this list.
      if (document.activeElement === document.body) document.getElementById(HEADING_ID)?.focus({ preventScroll: true });
    } catch (err) {
      console.error('Failed to generate packing list', err);
      toast.error(`Paklijst voor ${request.full_name} maken lukt niet. Probeer het opnieuw.`);
      // It may have failed halfway.
      void onSolved();
    }
    setBusy(false);
  }

  let action;
  if (signal.kind === 'packing_missing') {
    action = <Button variant={variant} busy={busy} onClick={() => void makeList()}>Paklijst maken</Button>;
  } else if (signal.kind === 'packing_stale') {
    // Rebuilding clears the ticks, so that choice belongs on the list itself.
    action = <Button variant={variant} to={signal.href}>Paklijst openen</Button>;
  } else if (request.phone) {
    action = (
      <Button variant={variant} icon={IconPhone} href={`tel:${request.phone.replace(/[^\d+]/g, '')}`} aria-label={`Bellen met ${request.full_name}`}>
        Bellen
      </Button>
    );
  } else {
    action = (
      <Button variant={variant} icon={IconMail} href={`mailto:${request.email}`} aria-label={`Mailen naar ${request.full_name}`}>
        Mailen
      </Button>
    );
  }

  return (
    <ListRow
      to={signal.href}
      title={signal.title}
      meta={(
        <span className="text-prose">
          {signal.date}&nbsp;· <span className={signal.kind === 'packing_missing' ? 'text-danger' : ''}>{keepUnits(signal.detail)}</span>
        </span>
      )}
      actions={action}
    />
  );
}

function JobRow({ job, packing }: { job: QuoteRequest; packing: Progress | null }) {
  return (
    <ListRow
      to={`/aanvragen/${job.id}`}
      leading={<DateBlock date={job.event_date} />}
      title={job.full_name}
      meta={(
        <>
          <Facts items={[job.event_city, `${job.guest_count} gasten`, job.event_time && `${job.event_time.slice(0, 5)} uur`]} />
          <span className="mt-1 block max-w-xs">
            {LEADS.includes(normalizeStatus(job.status)) && !packing ? 'Nog niet geboekt, geen paklijst' : <PackingProgress packing={packing} />}
          </span>
        </>
      )}
    />
  );
}

const jobs = (n: number) => `${n} ${n === 1 ? 'klus' : 'klussen'}`;

function FigureList({ figures: f }: { figures: Figures }) {
  return (
    <>
      <dl className="mt-1">
        <Figure label="Deze maand" value={formatEuro(f.month.revenue)} detail={jobs(f.month.jobs)} />
        <Figure label="Dit jaar" value={formatEuro(f.year.revenue)} detail={jobs(f.year.jobs)} />
        <Figure
          label="Openstaande offertes"
          value={formatEuro(f.openQuotes.value)}
          detail={`${f.openQuotes.count} ${f.openQuotes.count === 1 ? 'offerte' : 'offertes'}`}
        />
        <Figure
          label="Nieuwe aanvragen"
          value={(
            <Link to="/aanvragen" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end rounded-field text-gold-light underline underline-offset-4 hover:text-ink">
              {f.newRequests}<span className="sr-only"> bekijken</span>
            </Link>
          )}
          detail="nog niet bekeken"
        />
      </dl>
      <p className="mt-3 text-small text-muted">De bedragen per maand en jaar komen uit offertes die de klant accepteerde.</p>
    </>
  );
}

function Figure({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
      <dt className="text-body text-prose">{label}</dt>
      <dd className="text-right">
        <span className="block text-body font-semibold text-ink">{value}</span>
        <span className="block text-small text-muted">{detail}</span>
      </dd>
    </div>
  );
}

function FigureSkeleton() {
  return (
    <div className="mt-1">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center justify-between gap-4 border-b border-line py-4">
          <Skeleton className="h-4 w-36" /><Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}
