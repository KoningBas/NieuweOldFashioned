// What still has to go into the van, for which job. The screen you open next to
// it, on a phone.

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { keepUnits, toDateOnly } from '../../shared/lib/format';
import { isDead } from '../../shared/lib/workflow';
import type { PackingList, QuoteRequest } from '../../shared/types/db';
import { addDays } from '../components/agenda/days';
import { PackingProgress } from '../components/PackingProgress';
import { AdminLayout } from '../layout/AdminLayout';
import { generatePackingList } from '../lib/generatePacking';
import { packingDeadline, packingGroups } from '../lib/packingJobs';
import type { Progress } from '../lib/today';
import { unwrap, useLoad } from '../lib/useLoad';
import { Button } from '../ui/Button';
import { DateBlock } from '../ui/DateBlock';
import { Disclosure } from '../ui/Disclosure';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { List, ListRow } from '../ui/List';
import { SkeletonList } from '../ui/Skeleton';
import { useToast } from '../ui/Toast';

interface Job extends QuoteRequest {
  /** Null while the job has no list. */
  packing: Progress | null;
}

type ListRowData = Pick<PackingList, 'request_id'> & { packing_list_items: { is_checked: boolean }[] };

async function load(): Promise<Job[]> {
  // Every job still to come, whatever its status: a customer who already paid
  // still needs a bar. From yesterday, because an evening runs past midnight.
  const requests: QuoteRequest[] = (unwrap(await supabase
    .from('quote_requests').select('*')
    .gte('event_date', addDays(toDateOnly(new Date()), -1))
    .order('event_date')) ?? []).filter((r: QuoteRequest) => !isDead(r.status));
  if (requests.length === 0) return [];

  // Lines nested per list: as one flat table a full season would run into the
  // thousand-row limit of the database API.
  const lists = (unwrap(await supabase
    .from('packing_lists').select('request_id, packing_list_items(is_checked)')
    .in('request_id', requests.map((r) => r.id))) ?? []) as ListRowData[];
  const progress = new Map(lists.map((l) => [l.request_id, {
    total: l.packing_list_items.length,
    checked: l.packing_list_items.filter((i) => i.is_checked).length,
  }]));

  return requests.map((r) => ({ ...r, packing: progress.get(r.id) ?? null }));
}

export function PackingLists() {
  const { data: jobs, error, loading, setData, reload } = useLoad(load, []);

  const now = new Date();
  const today = toDateOnly(now);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the day counts, not the minute
  const groups = useMemo(() => packingGroups(jobs ?? [], now), [jobs, today]);
  // Gold marks where to start.
  const firstWithout = groups.ahead.flatMap((g) => g.jobs).find((j) => !j.packing)?.id;

  const row = (job: Job) => (
    <JobRow
      key={job.id} job={job} now={now} first={job.id === firstWithout}
      onMade={(packing) => setData((all) => all.map((j) => (j.id === job.id ? { ...j, packing } : j)))}
      onFailed={reload}
    />
  );

  return (
    <AdminLayout title="Inpakken">
      {!jobs ? (
        error
          ? <ErrorState title="De klussen laden lukt niet" onRetry={() => void reload()} busy={loading} />
          : <SkeletonList rows={5} />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.ahead.length === 0 && (
            <EmptyState title="Niets om in te pakken" action={<Button to="/aanvragen">Naar aanvragen</Button>}>
              Er zijn geen klussen op komst. Een aanvraag met een datum in de toekomst staat hier vanzelf, met een knop
              om de paklijst te maken.
            </EmptyState>
          )}
          {groups.ahead.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h2 className="mb-2 text-small font-medium text-prose">{group.label}</h2>
              <List>{group.jobs.map(row)}</List>
            </section>
          ))}
          {groups.past.length > 0 && (
            <div className="rounded-card border border-line bg-surface-elevated">
              <Disclosure summary={<>Gisteren <span className="text-muted">{groups.past.length}</span></>}>
                <ul className="-m-4">{groups.past.map(row)}</ul>
              </Disclosure>
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  );
}

const todo = (packing: Progress | null) => {
  if (!packing) return 'nog geen paklijst';
  return packing.total > 0 ? 'nog niet klaar' : 'paklijst is leeg';
};

function JobRow({ job, now, first, onMade, onFailed }: {
  job: Job;
  now: Date;
  first: boolean;
  onMade: (packing: Progress) => void;
  onFailed: () => Promise<void>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { packing } = job;
  const deadline = packingDeadline(job, packing, now);

  // The button goes once the list is there; focus moves to the link that opens it.
  const title = useRef<HTMLSpanElement>(null);
  const made = useRef(false);
  useEffect(() => {
    if (!packing || !made.current) return;
    made.current = false;
    if (document.activeElement === document.body) title.current?.closest('a')?.focus({ preventScroll: true });
  }, [packing]);

  async function makeList() {
    setBusy(true);
    try {
      const { items } = await generatePackingList(job, null);
      made.current = true;
      onMade({ total: items.length, checked: 0 });
      toast.success(`Paklijst voor ${job.full_name} gemaakt`);
    } catch (err) {
      console.error('Failed to generate packing list', err);
      toast.error(`Paklijst voor ${job.full_name} maken lukt niet. Probeer het opnieuw.`);
      // It may have failed halfway.
      await onFailed();
    }
    setBusy(false);
  }

  return (
    <ListRow
      to={`/aanvragen/${job.id}?tab=paklijst`}
      leading={<DateBlock date={job.event_date} />}
      title={<span ref={title}>{job.full_name}</span>}
      meta={(
        <>
          <span className={`block ${deadline.urgent ? 'text-danger' : 'text-prose'}`}>
            {keepUnits(deadline.label)}{deadline.urgent && `, ${todo(packing)}`}
          </span>
          <Facts items={[job.event_city, `${job.guest_count} gasten`, job.cocktail_count > 0 && `${job.cocktail_count} cocktails`]} />
          {packing && <span className="mt-1 block max-w-xs"><PackingProgress packing={packing} /></span>}
        </>
      )}
      actions={!packing && (
        <Button variant={first ? 'primary' : 'secondary'} busy={busy} onClick={() => void makeList()} aria-label={`Paklijst maken voor ${job.full_name}`}>
          Paklijst maken
        </Button>
      )}
    />
  );
}
