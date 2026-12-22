import { useId, useRef } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { AdminLayout } from '../layout/AdminLayout';
import { closesAfterMidnight, hoursProblem } from '../lib/openingHours';
import { SaveStatusProvider, useRowSaver } from '../lib/saveState';
import { unwrap, useLoad, type SetData } from '../lib/useLoad';
import { ErrorState } from '../ui/ErrorState';
import { List } from '../ui/List';
import { SaveIndicator } from '../ui/SaveIndicator';
import { SkeletonList } from '../ui/Skeleton';
import { Switch } from '../ui/Switch';
import { TextField } from '../ui/TextField';
import type { Availability as Day } from '../../shared/types/db';

const WEEKDAYS = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
/** Monday first; the database counts from Sunday. */
const mondayFirst = (list: Day[]) => [...list].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7));

/** The database adds seconds. */
const hhmm = (time: string) => time.slice(0, 5);

export function Availability() {
  const { data, setData, error, loading, reload } = useLoad(async () => {
    const days: Day[] = unwrap(await supabase.from('availability').select('*')) ?? [];
    if (days.length === 0) throw new Error('No rows in availability');
    return mondayFirst(days);
  }, []);

  return (
    <SaveStatusProvider>
      <AdminLayout title="Openingstijden">
        <div className="flex max-w-2xl flex-col gap-4">
          <p className="max-w-prose text-body text-prose">
            Je wijzigingen staan meteen op de site. Op een gesloten dag kunnen klanten geen datum kiezen.
          </p>
          {error && !data ? (
            <ErrorState title="Openingstijden laden lukt niet" onRetry={() => void reload()} busy={loading} />
          ) : !data ? <SkeletonList rows={7} /> : <Week days={data} setDays={setData} />}
        </div>
      </AdminLayout>
      <SaveIndicator />
    </SaveStatusProvider>
  );
}

function Week({ days, setDays }: { days: Day[]; setDays: SetData<Day[]> }) {
  const latest = useRef(days);
  latest.current = days;

  const saver = useRowSaver({
    key: 'openingstijden',
    save: async (id) => {
      const day = latest.current.find((d) => d.id === id);
      if (!day) return null;
      // Times that cannot be right stay on the screen, with the reason beside them.
      const times = hoursProblem(hhmm(day.start_time), hhmm(day.end_time))
        ? {} : { start_time: day.start_time, end_time: day.end_time };
      const { error } = await supabase.from('availability').update({ is_available: day.is_available, ...times }).eq('id', id);
      if (!error) return null;
      console.error('Failed to save opening hours', error);
      return 'Opslaan lukt niet. Je wijziging staat er nog.';
    },
  });

  function update(day: Day, values: Partial<Day>) {
    const next = { ...day, ...values };
    setDays((all) => all.map((d) => (d.id === day.id ? next : d)));
    if ('is_available' in values || !hoursProblem(hhmm(next.start_time), hhmm(next.end_time))) saver.touch(day.id);
  }

  return (
    <List label="Dagen van de week">
      {days.map((day) => <DayRow key={day.id} day={day} onChange={(values) => update(day, values)} />)}
    </List>
  );
}

function DayRow({ day, onChange }: { day: Day; onChange: (values: Partial<Day>) => void }) {
  const id = useId();
  const name = WEEKDAYS[day.weekday];
  const start = hhmm(day.start_time);
  const end = hhmm(day.end_time);
  const problem = day.is_available ? hoursProblem(start, end) : null;

  return (
    <li className="flex flex-wrap items-start gap-x-6 gap-y-2 border-b border-line px-4 py-3 last:border-b-0">
      <div className="flex min-h-11 w-full items-center justify-between gap-4 sm:w-56">
        <span id={id}>
          <span className="block text-body font-medium text-ink">{name}</span>
          <span className="block text-small text-muted">{day.is_available ? 'Open' : 'Gesloten'}</span>
        </span>
        <Switch hideLabel label={`${name} open`} checked={day.is_available} onChange={(is_available) => onChange({ is_available })} />
      </div>
      {day.is_available && (
        <div role="group" aria-labelledby={id} className="grid w-full grid-cols-2 gap-4 pb-1 sm:ml-auto sm:w-72">
          <TextField
            type="time" label="Van" value={start} onChange={(start_time) => onChange({ start_time })}
            error={problem?.start && `${problem.start} Nog niet opgeslagen.`}
          />
          <TextField
            type="time" label="Tot" value={end} onChange={(end_time) => onChange({ end_time })}
            hint={end === '00:00' ? 'Middernacht' : closesAfterMidnight(start, end) && 'Na middernacht'}
            error={problem?.end && `${problem.end} Nog niet opgeslagen.`}
          />
        </div>
      )}
    </li>
  );
}
