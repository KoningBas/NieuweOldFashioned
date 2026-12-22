// Date/number formatting helpers shared across admin screens.
//
// Dates coming from Supabase `date` columns arrive as 'YYYY-MM-DD' strings.
// We must treat them as local calendar days, never as UTC instants — see the
// toDateOnly() note in ./availability.ts for why. parseDateOnly() builds a
// Date at local midnight so day-of-week and comparisons stay correct.

export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const NL_DATE = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const NL_DATE_LONG = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const NL_EURO_WHOLE = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const NL_EURO_CENTS = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** e.g. "za 12 jul 2026" */
export function formatDateNL(value: string): string {
  return NL_DATE.format(parseDateOnly(value));
}

/** e.g. "zaterdag 12 juli 2026" */
export function formatDateLongNL(value: string): string {
  return NL_DATE_LONG.format(parseDateOnly(value));
}

/** Keeps a number and what it counts on one line: "8 dagen". */
export const keepUnits = (text: string) => text.replace(/(\d) /g, '$1\u00a0');

/** "€ 1.240" for a whole amount, "€ 8,50" when there are cents. */
export function formatEuro(value: number): string {
  // Decide on whole cents, so 7.999 prints as "€ 8" and not "€ 8,00".
  const whole = Math.round(value * 100) % 100 === 0;
  return (whole ? NL_EURO_WHOLE : NL_EURO_CENTS).format(value);
}
