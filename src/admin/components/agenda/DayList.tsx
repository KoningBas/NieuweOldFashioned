// Days as rows, for where a cell has no room for names: a phone, and a week on
// anything narrower than a wide desktop.

import { DateBlock } from '../../ui/DateBlock';
import { Facts } from '../../ui/Facts';
import { List, ListRow } from '../../ui/List';
import { IconBlock } from '../icons';
import type { AgendaDay } from './data';
import { dayMonth, KIND_LABELS, kindOf } from './days';
import { KindDot } from './marks';

interface Props {
  label: string;
  days: AgendaDay[];
  today: string;
  /** Off where every day falls in the month above the list. */
  showMonth?: boolean;
  onOpen: (date: string) => void;
}

export function DayList({ label, ...rows }: Props) {
  return <List label={label}><DayRows {...rows} /></List>;
}

export function DayRows({ days, today, showMonth = false, onOpen }: Omit<Props, 'label'>) {
  return days.map((day) => (
    <ListRow
      key={day.date}
      onClick={() => onOpen(day.date)}
      leadingAt="top"
      leading={<DateBlock date={day.date} month={showMonth} isToday={day.date === today} />}
      title={<DaySummary day={day} />}
    />
  ));
}

function DaySummary({ day: { date, events, block, closed } }: { day: AgendaDay }) {
  return (
    <span className={`flex flex-col gap-2 ${block || events.length > 0 ? '' : 'min-h-10 justify-center'}`}>
      <span className="sr-only">{dayMonth(date)}: </span>
      {block && (
        <span className="flex items-start gap-2 font-normal text-prose">
          <IconBlock size={16} className="-ml-1 mt-1 shrink-0 text-muted" />
          <span className="min-w-0 break-words">Geblokkeerd{block.reason && `: ${block.reason}`}</span>
        </span>
      )}
      {events.map((e) => {
        const kind = kindOf(e.status)!;
        return (
          <span key={e.id} className="flex gap-3">
            <span className="flex h-6 items-center"><KindDot kind={kind} /></span>
            <span className="min-w-0 break-words">
              {e.full_name}<span className="sr-only">, {KIND_LABELS[kind]}</span>
              <span className="block text-small font-normal text-muted">
                <Facts items={[e.event_time && `${e.event_time.slice(0, 5)} uur`, e.event_city, `${e.guest_count} gasten`]} />
              </span>
            </span>
          </span>
        );
      })}
      {!block && events.length === 0 && (
        <span className="font-normal text-muted">{closed ? 'Gesloten' : 'Vrij'}</span>
      )}
    </span>
  );
}
