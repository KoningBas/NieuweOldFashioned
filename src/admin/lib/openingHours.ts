// A day may close after midnight: the database then holds an end time that is
// earlier than the start time (16:00 to 00:00, 18:00 to 01:00). The site reads
// it the same way.

/** Later than this and an end before the start is a typing mistake. */
const LATEST_AFTER_MIDNIGHT = '06:00';

export interface HoursProblem {
  start?: string;
  end?: string;
}

/** Times as "18:00". Null when the pair can be saved. */
export function hoursProblem(start: string, end: string): HoursProblem | null {
  if (!start || !end) {
    return {
      ...(start ? null : { start: 'Vul een tijd in.' }),
      ...(end ? null : { end: 'Vul een tijd in.' }),
    };
  }
  if (start === end) return { end: 'De eindtijd is gelijk aan de starttijd.' };
  if (end < start && end > LATEST_AFTER_MIDNIGHT) {
    return { end: 'De eindtijd ligt voor de starttijd. Na middernacht kan tot 06:00.' };
  }
  return null;
}

export const closesAfterMidnight = (start: string, end: string) =>
  Boolean(start && end) && end < start && hoursProblem(start, end) === null;
