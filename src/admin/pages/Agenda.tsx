// Is this day free, and what is on it? The view, the date and the open day live
// in the address, so coming back from a request lands where you were.

import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { parseDateOnly, toDateOnly } from '../../shared/lib/format';
import { loadAgenda, type AgendaDay } from '../components/agenda/data';
import { DayGrid, DayGridSkeleton } from '../components/agenda/DayGrid';
import { DayList, DayRows } from '../components/agenda/DayList';
import { DaySheet } from '../components/agenda/DaySheet';
import {
  dayMonth, eventsByDay, parseDay, periodLabel, samePeriod, shiftPeriod, tabStop, weekOf, weeksOfMonth, type View,
} from '../components/agenda/days';
import { Legend } from '../components/agenda/marks';
import { IconChevronLeft, IconChevronRight } from '../components/icons';
import { AdminLayout } from '../layout/AdminLayout';
import { useLoad } from '../lib/useLoad';
import { insertOnce, removeOnce } from '../lib/write';
import { Button } from '../ui/Button';
import { Disclosure } from '../ui/Disclosure';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { IconButton } from '../ui/IconButton';
import { Segmented } from '../ui/Segmented';
import { useToast } from '../ui/Toast';
import type { BlockedDate } from '../../shared/types/db';

const VIEWS = [{ value: 'maand', label: 'Maand' }, { value: 'week', label: 'Week' }] as const;

/** Postgres: another row already has this value. */
const DUPLICATE = '23505';
function isDuplicate(error: unknown) {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return (e?.code ?? e?.cause?.code) === DUPLICATE;
}

export function Agenda() {
  const { data, error, loading, setData, reload } = useLoad(loadAgenda, []);
  const toast = useToast();

  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const today = toDateOnly(new Date());
  const view: View = params.get('weergave') === 'week' ? 'week' : 'maand';
  const anchor = parseDay(params.get('datum')) ?? today;
  const openDate = parseDay(params.get('dag'));

  // The day the arrow keys are on. Not in the address: a held key would write
  // to the history dozens of times a second.
  const [cursor, setCursor] = useState<string | null>(null);
  const tabDay = tabStop(view, anchor, cursor, today);

  const weeks = useMemo(() => (view === 'week' ? [weekOf(anchor)] : weeksOfMonth(anchor)), [view, anchor]);
  const month = anchor.slice(0, 7);
  const label = periodLabel(view, anchor);

  const dayOf = useMemo(() => {
    const events = eventsByDay(data?.requests ?? []);
    const blocks = new Map((data?.blocked ?? []).map((b) => [b.blocked_date, b]));
    return (date: string): AgendaDay => ({
      date,
      events: events.get(date) ?? [],
      block: blocks.get(date) ?? null,
      closed: data?.closedWeekdays.has(parseDateOnly(date).getDay()) ?? false,
    });
  }, [data]);

  function show(next: { view?: View; date?: string }, options?: { replace: boolean }) {
    const query = new URLSearchParams();
    const [v, date] = [next.view ?? view, next.date ?? anchor];
    if (v === 'week') query.set('weergave', v);
    if (date !== today) query.set('datum', date);
    setParams(query, options);
  }

  function openDay(date: string) {
    setCursor(date);
    const query = new URLSearchParams(params);
    query.set('dag', date);
    setParams(query, { state: { openedHere: true } });
  }

  function closeDay() {
    if (!openDate) return;
    // Going back keeps the history as it was before the day opened. After a
    // reload or a shared link there may be nothing to go back to.
    if ((location.state as { openedHere?: boolean } | null)?.openedHere) { void navigate(-1); return; }
    const query = new URLSearchParams(params);
    query.delete('dag');
    setParams(query, { replace: true });
  }

  function moveTo(date: string) {
    setCursor(date);
    if (!samePeriod(view, date, anchor)) show({ date }, { replace: true });
  }

  async function blockDay(date: string, reason: string): Promise<boolean> {
    try {
      const row = await insertOnce<BlockedDate>('blocked_dates', {
        id: crypto.randomUUID(), blocked_date: date, reason: reason.trim() || null,
      });
      setData((d) => ({ ...d, blocked: [...d.blocked.filter((b) => b.blocked_date !== date), row] }));
      toast.success(`${dayMonth(date)} is geblokkeerd`);
      return true;
    } catch (err) {
      if (isDuplicate(err)) {
        toast.error(`${dayMonth(date)} was al geblokkeerd`);
      } else {
        console.error('Failed to block date', err);
        toast.error(`${dayMonth(date)} blokkeren lukt niet. Probeer het opnieuw.`);
      }
      await reload();
      return false;
    }
  }

  async function unblockDay({ date, block }: AgendaDay): Promise<boolean> {
    if (!block) return true;
    try {
      if (!(await removeOnce('blocked_dates', block.id)).gone) throw new Error('Not removed');
      setData((d) => ({ ...d, blocked: d.blocked.filter((b) => b.id !== block.id) }));
      toast.undo('Blokkade opgeheven', async () => {
        try {
          // The whole row, so the reason and the id are what they were.
          await insertOnce('blocked_dates', { ...block });
          setData((d) => ({ ...d, blocked: [...d.blocked.filter((b) => b.blocked_date !== date), block] }));
          toast.success(`${dayMonth(date)} is weer geblokkeerd`);
        } catch (err) {
          console.error('Failed to restore blocked date', err);
          toast.error(`${dayMonth(date)} weer blokkeren lukt niet. Blokkeer de dag opnieuw.`);
          await reload();
        }
      });
      return true;
    } catch (err) {
      console.error('Failed to unblock date', err);
      toast.error(`De blokkade van ${dayMonth(date)} opheffen lukt niet. Probeer het opnieuw.`);
      await reload();
      return false;
    }
  }

  const listed = view === 'week'
    ? weeks[0].map(dayOf)
    : weeks.flat().filter((date) => date.startsWith(month)).map(dayOf)
      .filter((day) => day.events.length > 0 || day.block || day.date === today);
  // This month starts at today; what has been steps back.
  const earlier = view === 'maand' && month === today.slice(0, 7) ? listed.filter((day) => day.date < today) : [];
  const upcoming = listed.slice(earlier.length);

  return (
    <AdminLayout
      title="Agenda"
      actions={(
        <Segmented
          label="Weergave" value={view} options={VIEWS}
          onChange={(v) => show({ view: v, date: tabDay })}
        />
      )}
    >
      <div className="mb-3 flex min-h-12 items-center">
        <h2 aria-live="polite" className="min-w-0 flex-1 text-balance text-title">
          <span className="min-[360px]:hidden">{periodLabel(view, anchor, true)}</span>
          <span className="hidden min-[360px]:inline">{label}</span>
        </h2>
        <IconButton
          icon={IconChevronLeft} label={view === 'week' ? 'Vorige week' : 'Vorige maand'}
          onClick={() => show({ date: shiftPeriod(view, anchor, -1) })}
        />
        <IconButton
          icon={IconChevronRight} label={view === 'week' ? 'Volgende week' : 'Volgende maand'}
          onClick={() => show({ date: shiftPeriod(view, anchor, 1) })}
        />
        <Button className="md:ml-2" onClick={() => { setCursor(null); show({ date: today }); }}>Vandaag</Button>
      </div>

      {!data ? (
        error
          ? <ErrorState title="De agenda laden lukt niet" onRetry={() => void reload()} busy={loading} />
          : <DayGridSkeleton weeks={weeks.length} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className={view === 'week' ? 'hidden xl:block' : ''}>
            <DayGrid
              label={label} weeks={weeks} month={view === 'maand' ? month : undefined}
              today={today} tabDay={tabDay} dayOf={dayOf} onOpen={openDay} onMove={moveTo}
            />
          </div>
          <Legend />
          <div className={`mt-2 ${view === 'week' ? 'order-first mt-0 xl:hidden' : 'md:hidden'}`}>
            {upcoming.length > 0 ? (
              <DayList label={label} days={upcoming} today={today} showMonth={view === 'week'} onOpen={openDay} />
            ) : (
              <EmptyState title={`Niets gepland in ${label.toLowerCase()}`}>
                Tik op een dag om die te blokkeren.
              </EmptyState>
            )}
            {earlier.length > 0 && (
              <div className="mt-4 rounded-card border border-line bg-surface-elevated">
                <Disclosure summary={<>Eerder deze maand <span className="text-muted">{earlier.length}</span></>}>
                  <ul className="-m-4"><DayRows days={earlier} today={today} onOpen={openDay} /></ul>
                </Disclosure>
              </div>
            )}
          </div>
        </div>
      )}

      <DaySheet
        day={data && openDate ? dayOf(openDate) : null}
        packageNames={data?.packageNames ?? new Map()}
        onClose={closeDay} onBlock={blockDay} onUnblock={unblockDay}
      />
    </AdminLayout>
  );
}
