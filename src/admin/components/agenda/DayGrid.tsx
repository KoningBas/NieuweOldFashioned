// The month or one week as a grid. One day takes the Tab key; the arrows, Home,
// End, Page Up and Page Down go on from there.

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { parseDateOnly } from '../../../shared/lib/format';
import { Facts } from '../../ui/Facts';
import { IconBlock } from '../icons';
import type { AgendaDay, AgendaEvent } from './data';
import { dayForKey, dayLabel, dayMonthShort, dayState, kindOf } from './days';
import { BLOCKED_PATTERN, KindDot } from './marks';

const WEEKDAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

/** What fits in a cell; the day itself shows the rest. */
const MAX_SHOWN = 3;

interface Props {
  label: string;
  weeks: string[][];
  /** 'YYYY-MM'. Days outside it step back. Leave it out for a week. */
  month?: string;
  today: string;
  /** The day that takes the Tab key. */
  tabDay: string;
  dayOf: (date: string) => AgendaDay;
  onOpen: (date: string) => void;
  onMove: (date: string) => void;
}

export function DayGrid({ label, weeks, month, today, tabDay, dayOf, onOpen, onMove }: Props) {
  const grid = useRef<HTMLDivElement>(null);
  // Set by a key press. The day may only be drawn after the month has changed.
  const goTo = useRef<string | null>(null);

  useEffect(() => {
    if (!goTo.current || goTo.current !== tabDay) return;
    const button = grid.current?.querySelector<HTMLElement>(`[data-day="${tabDay}"]`);
    button?.focus();
    if (button) goTo.current = null;
  }, [tabDay, weeks]);

  function onKeyDown(e: KeyboardEvent, from: string) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const next = dayForKey(e.key, from);
    if (!next) return;
    e.preventDefault();
    goTo.current = next;
    onMove(next);
  }

  return (
    <div
      ref={grid}
      role="grid"
      aria-label={label}
      className="-mx-4 border-y border-line bg-surface-elevated md:mx-0 md:overflow-hidden md:rounded-card md:border-x"
    >
      <div role="row" className="grid grid-cols-7 border-b border-line">
        {WEEKDAYS.map((day) => (
          <div key={day} role="columnheader" aria-label={day} className="py-2 text-center text-small text-prose">
            {day.slice(0, 2)}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} role="row" className="group/week grid grid-cols-7">
          {week.map((date) => (
            <div
              key={date}
              role="gridcell"
              className="border-line group-last/week:border-b-0 md:border-b md:border-r md:last:border-r-0"
            >
              <Cell
                day={dayOf(date)}
                today={today}
                outside={month !== undefined && !date.startsWith(month)}
                roomy={month === undefined}
                tabIndex={date === tabDay ? 0 : -1}
                onOpen={onOpen}
                onKeyDown={onKeyDown}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Cell({ day, today, outside, roomy, tabIndex, onOpen, onKeyDown }: {
  day: AgendaDay;
  today: string;
  outside: boolean;
  /** One week: room for names and times. */
  roomy: boolean;
  tabIndex: number;
  onOpen: (date: string) => void;
  onKeyDown: (e: KeyboardEvent, from: string) => void;
}) {
  const { date, events, block } = day;
  // A job on a day you are normally closed is not crossed out.
  const closed = dayState(day) === 'closed' && events.length === 0;
  const isToday = date === today;
  const number = parseDateOnly(date).getDate();
  const shown = roomy ? events : events.slice(0, MAX_SHOWN);
  const hidden = events.length - shown.length;

  let tone = 'text-ink';
  if (isToday) tone = 'bg-gold font-semibold text-on-gold';
  else if (outside || closed) tone = 'text-muted';

  return (
    <button
      type="button"
      data-day={date}
      tabIndex={tabIndex}
      aria-label={dayLabel(day, today)}
      aria-current={isToday ? 'date' : undefined}
      aria-haspopup="dialog"
      onClick={() => onOpen(date)}
      onKeyDown={(e) => onKeyDown(e, date)}
      style={block ? BLOCKED_PATTERN : undefined}
      className={`flex h-full min-h-14 w-full flex-col items-center gap-1 pb-1.5 pt-1 text-left transition-colors duration-fast hover:bg-surface-raised focus-visible:-outline-offset-2 md:items-stretch md:gap-1.5 md:p-1.5 xl:p-2 ${
        roomy ? 'md:min-h-48' : 'md:min-h-28'
      } ${outside ? 'bg-surface' : ''}`}
    >
      <span className={`flex h-7 min-w-7 items-center justify-center self-center rounded-full text-body md:self-start ${tone} ${closed && !isToday ? 'line-through' : ''}`}>
        {outside && number === 1
          ? <><span className="md:hidden">{number}</span><span className="hidden px-1 md:inline">{dayMonthShort(date)}</span></>
          : number}
      </span>

      <span className="flex h-3 items-center gap-1 md:hidden">
        {block && <IconBlock size={12} className="text-prose" />}
        {shown.map((e) => <KindDot key={e.id} kind={kindOf(e.status)!} />)}
        {hidden > 0 && <span className="text-caption text-prose">+{hidden}</span>}
      </span>

      <span className="hidden min-w-0 flex-col gap-1 md:flex">
        {block && (
          <span className="flex items-start gap-1.5 text-small text-prose">
            <IconBlock size={14} className="mt-0.5 shrink-0 text-muted" />
            <span className={`min-w-0 ${roomy ? 'break-words' : 'truncate'} ${block.reason ? '' : 'hidden xl:inline'}`}>
              {block.reason || 'Geblokkeerd'}
            </span>
          </span>
        )}
        {shown.map((e) => (roomy ? <WeekEvent key={e.id} event={e} /> : <MonthEvent key={e.id} event={e} />))}
        {hidden > 0 && <span className="text-small text-prose">+{hidden} meer</span>}
      </span>
    </button>
  );
}

function MonthEvent({ event }: { event: AgendaEvent }) {
  return (
    <span className="flex items-center gap-1.5 text-small">
      <KindDot kind={kindOf(event.status)!} />
      <span className="min-w-0 truncate text-ink">
        {event.event_city}<span className="hidden text-muted xl:inline"> · {event.guest_count}p</span>
      </span>
    </span>
  );
}

function WeekEvent({ event }: { event: AgendaEvent }) {
  return (
    <span className="flex gap-1.5 border-b border-line py-1 text-small last:border-b-0">
      <span className="flex h-5 items-center"><KindDot kind={kindOf(event.status)!} /></span>
      <span className="min-w-0 hyphens-auto break-words">
        <span className="block font-medium text-ink">{event.full_name}</span>
        <span className="block text-muted">
          <Facts items={[event.event_time?.slice(0, 5), event.event_city, `${event.guest_count}p`]} />
        </span>
      </span>
    </span>
  );
}

/** Same outline while the days load. */
export function DayGridSkeleton({ weeks }: { weeks: number }) {
  return (
    <div role="status" className="-mx-4 border-y border-line bg-surface-elevated md:mx-0 md:rounded-card md:border-x">
      <span className="sr-only">Laden</span>
      <div className="h-9 border-b border-line" />
      {Array.from({ length: weeks }, (_, week) => (
        <div key={week} className="grid grid-cols-7">
          {WEEKDAYS.map((day) => (
            <div key={day} className={`flex min-h-14 justify-center pt-2 md:justify-start md:pl-3 md:pt-3 ${weeks === 1 ? 'md:min-h-48' : 'md:min-h-28'}`}>
              <span aria-hidden="true" className="h-5 w-5 animate-pulse rounded-full bg-line" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
