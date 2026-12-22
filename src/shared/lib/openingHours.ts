import type { Availability } from '../types/db';

export type DayHours = Pick<Availability, 'weekday' | 'is_available' | 'start_time' | 'end_time'>;

/** `time` is null on a closed day. */
export interface HoursRow {
  label: string;
  time: string | null;
}

const FULL = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
const SHORT = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
/** Tuesday first, so the closed Sunday and Monday end up together at the bottom. */
const ORDER = [2, 3, 4, 5, 6, 0, 1];

const open = (weekday: number, start_time: string, end_time: string): DayHours => ({
  weekday, is_available: true, start_time, end_time,
});
const closed = (weekday: number): DayHours => ({ weekday, is_available: false, start_time: '', end_time: '' });

/** What the site shows until, or instead of, the hours from the database. */
export const FALLBACK_HOURS: DayHours[] = [
  open(2, '16:00', '23:00'),
  open(3, '16:00', '00:00'),
  open(4, '15:00', '01:00'),
  open(5, '14:00', '02:00'),
  open(6, '14:00', '02:00'),
  closed(0),
  closed(1),
];

/** A week with a day missing would leave a hole in the list. */
export function isComplete(days: DayHours[]): boolean {
  return ORDER.every((weekday) => days.some((day) => day.weekday === weekday));
}

/** Neighbouring days (in ORDER) that share a key become one run. */
function runs(days: DayHours[], keyOf: (day: DayHours) => string): DayHours[][] {
  const result: DayHours[][] = [];
  for (const weekday of ORDER) {
    const day = days.find((d) => d.weekday === weekday);
    if (!day) continue;
    const last = result[result.length - 1];
    if (last !== undefined && keyOf(last[0]) === keyOf(day)) last.push(day);
    else result.push([day]);
  }
  return result;
}

function times(day: DayHours, separator: string): string | null {
  return day.is_available ? day.start_time.slice(0, 5) + separator + day.end_time.slice(0, 5) : null;
}

/** One row per open day; only closed days are joined. */
export function fullHours(days: DayHours[]): HoursRow[] {
  return runs(days, (day) => (day.is_available ? `open-${day.weekday}` : 'closed')).map((run) => {
    const first = FULL[run[0].weekday];
    const last = FULL[run[run.length - 1].weekday];
    const label = run.length === 1 ? first : `${first} ${run.length === 2 ? '&' : '–'} ${last}`;
    return { label, time: times(run[0], ' – ') };
  });
}

/** The short list in the footer: equal hours are joined. */
export function compactHours(days: DayHours[]): HoursRow[] {
  return runs(days, (day) => times(day, '–') ?? 'closed').map((run) => ({
    label:
      run.length === 1
        ? FULL[run[0].weekday]
        : `${SHORT[run[0].weekday]} – ${SHORT[run[run.length - 1].weekday]}`,
    time: times(run[0], '–'),
  }));
}
