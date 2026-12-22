import { dateParts } from '../lib/today';

interface Props {
  date: string;
  /** Leave the month out where the list already covers one month. */
  month?: boolean;
  isToday?: boolean;
}

/** The day at the start of a row, so a list can be scanned by date. */
export function DateBlock({ date, month: showMonth = true, isToday = false }: Props) {
  const { weekday, day, month } = dateParts(date);
  return (
    <span className="block w-11 text-center text-caption text-prose">
      {weekday}
      <span className={`mx-auto block text-title ${isToday ? 'w-8 rounded-full bg-gold leading-8 text-on-gold' : 'text-ink'}`}>{day}</span>
      {showMonth && month}
    </span>
  );
}
