// Date arithmetic behind the month calendar. Weeks run from Monday to Sunday.

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Same day in another month, or that month's last day when it is shorter. */
export function addMonths(d: Date, n: number): Date {
  const lastDay = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), lastDay));
}

/** 0 for Monday up to 6 for Sunday. */
function weekdayFromMonday(d: Date): number {
  return (d.getDay() + 6) % 7;
}

/** The days of a month in rows of seven, with null in front of the 1st. */
export function monthWeeks(month: Date): (Date | null)[][] {
  const first = startOfMonth(month);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: weekdayFromMonday(first) }, () => null);
  for (let i = 0; i < days; i++) cells.push(addDays(first, i));

  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Where a key takes the focus in the day grid, or null when the grid ignores that key. */
export function moveDay(key: string, from: Date): Date | null {
  switch (key) {
    case 'ArrowLeft': return addDays(from, -1);
    case 'ArrowRight': return addDays(from, 1);
    case 'ArrowUp': return addDays(from, -7);
    case 'ArrowDown': return addDays(from, 7);
    case 'Home': return addDays(from, -weekdayFromMonday(from));
    case 'End': return addDays(from, 6 - weekdayFromMonday(from));
    case 'PageUp': return addMonths(from, -1);
    case 'PageDown': return addMonths(from, 1);
    default: return null;
  }
}
