import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvailabilityContext } from '../lib/availability';
import { isDateSelectable } from '../lib/availability';
import { toDateOnly, parseDateOnly, formatDateLongNL } from '../lib/format';
import { useHydrated } from '../lib/useHydrated';

interface Props {
  /** Selected date as 'YYYY-MM-DD', or '' when nothing is picked yet. */
  value: string;
  onChange: (value: string) => void;
  /** Availability rules; null while still loading — every day renders unselectable until it arrives. */
  ctx: AvailabilityContext | null;
  /** Tighter cells and padding, for forms where the calendar sits beside other
   *  fields rather than owning its own wizard step. */
  compact?: boolean;
}

const WEEKDAY_LABELS = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
const MONTH_YEAR = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function sameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
}
function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Struck through means "we are closed": a weekday with no opening hours, or a
 * date blocked by hand. Everything else that cannot be picked (past, inside the
 * booking notice, already booked) renders as a plain dimmed cell, which is what
 * the legend under the grid promises.
 *
 * This used to hard-code Sunday, so every Monday — equally closed — was dimmed
 * instead, and the legend called it "te snel of al bezet". Reading the rule off
 * `availability` keeps the two in step when the opening hours change.
 */
function isStruck(date: Date, ctx: AvailabilityContext | null): boolean {
  if (ctx === null) return false;
  const dayRule = ctx.availability.find((a) => a.weekday === date.getDay());
  if (!dayRule || !dayRule.is_available) return true;
  return ctx.blockedDates.some((b) => b.blocked_date === toDateOnly(date));
}

/**
 * The month on screen depends on today, and the HTML from the build knows only
 * the day it was made. Until the browser takes over, an empty frame of the same
 * height (five weeks) holds the place.
 */
export function Calendar(props: Props) {
  if (useHydrated()) return <MonthGrid {...props} />;
  return (
    <div
      className={`rounded-xl bg-surface border border-white/10 ${props.compact ? 'min-h-[21.5rem]' : 'min-h-[25rem]'}`}
    />
  );
}

function MonthGrid({ value, onChange, ctx, compact = false }: Props) {
  const today = useMemo(() => new Date(), []);
  const selected = value ? parseDateOnly(value) : null;

  // Every place the calendar reaches for an accent colour, in one spot.
  const accent = {
    rand: 'border-white/10',
    chroom: 'text-muted',
    knopHover: 'hover:bg-white/5 hover:text-gold-light',
    gekozen: 'bg-gold text-surface font-semibold shadow-[0_2px_10px_-2px_rgba(200,146,42,0.7)]',
    beschikbaar: 'text-white hover:bg-gold/15 hover:text-gold-light',
    vandaag: 'bg-gold-light',
    focus: 'focus-visible:outline-gold-light',
  };

  // The month currently on screen, and the day that owns keyboard focus.
  const [view, setView] = useState<Date>(() => startOfMonth(selected ?? today));
  const [focusDate, setFocusDate] = useState<Date>(() => selected ?? today);

  const gridRef = useRef<HTMLDivElement>(null);
  // Only steal DOM focus after a keyboard move, never on first paint.
  const shouldFocusRef = useRef(false);

  useEffect(() => {
    if (!shouldFocusRef.current || !gridRef.current) return;
    shouldFocusRef.current = false;
    const el = gridRef.current.querySelector<HTMLButtonElement>(`[data-date="${toDateOnly(focusDate)}"]`);
    el?.focus();
  }, [focusDate, view]);

  const canGoPrev = view > startOfMonth(today);

  /** Keyboard navigation may walk out of the visible month; the view follows it. */
  function moveFocus(next: Date) {
    shouldFocusRef.current = true;
    setFocusDate(next);
    if (!sameMonth(next, view)) setView(startOfMonth(next));
  }

  /**
   * The month buttons move the view. Keyboard focus moves along into the new
   * month — leaving it behind in the old one would drag the view straight back —
   * but DOM focus stays on the button that was clicked.
   */
  function showMonth(month: Date) {
    const start = startOfMonth(month);
    setView(start);
    setFocusDate(sameMonth(start, today) ? today : start);
  }

  function select(date: Date) {
    if (!ctx || !isDateSelectable(date, ctx)) return;
    onChange(toDateOnly(date));
    setFocusDate(date);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    let next: Date | null = null;
    switch (e.key) {
      case 'ArrowLeft': next = addDays(focusDate, -1); break;
      case 'ArrowRight': next = addDays(focusDate, 1); break;
      case 'ArrowUp': next = addDays(focusDate, -7); break;
      case 'ArrowDown': next = addDays(focusDate, 7); break;
      case 'Home': next = addDays(focusDate, -focusDate.getDay()); break;
      case 'End': next = addDays(focusDate, 6 - focusDate.getDay()); break;
      case 'PageUp': next = addMonths(focusDate, -1); break;
      case 'PageDown': next = addMonths(focusDate, 1); break;
      default: return;
    }
    e.preventDefault();
    moveFocus(next);
  }

  // Build the leading blanks + numbered days for the visible month.
  const first = startOfMonth(view);
  const offset = first.getDay(); // 0 = Sunday
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(view.getFullYear(), view.getMonth(), d));

  // A role="grid" whose cells are not wrapped in rows is a malformed grid to a
  // screen reader. The row elements carry display:contents, so the seven-column
  // layout below is unchanged.
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div className={`rounded-xl bg-surface border ${accent.rand} select-none ${compact ? 'p-3' : 'p-4 md:p-5'}`}>
      {/* Month navigation */}
      <div className={`flex items-center justify-between ${compact ? 'mb-1.5' : 'mb-3'}`}>
        <button
          type="button"
          onClick={() => canGoPrev && showMonth(addMonths(view, -1))}
          disabled={!canGoPrev}
          aria-label="Vorige maand"
          className={`grid place-items-center rounded-full ${accent.chroom} ${accent.knopHover} transition-colors duration-200 disabled:opacity-25 disabled:cursor-not-allowed disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 ${accent.focus} focus-visible:outline-offset-2 ${compact ? 'h-10 w-10' : 'h-11 w-11'}`}
        >
          <ChevronLeft />
        </button>
        <div aria-live="polite" className={`font-heading text-white tracking-wide ${compact ? 'text-base' : 'text-lg md:text-xl'}`}>
          {capitalize(MONTH_YEAR.format(view))}
        </div>
        <button
          type="button"
          onClick={() => showMonth(addMonths(view, 1))}
          aria-label="Volgende maand"
          className={`grid place-items-center rounded-full ${accent.chroom} ${accent.knopHover} transition-colors duration-200 focus-visible:outline focus-visible:outline-2 ${accent.focus} focus-visible:outline-offset-2 ${compact ? 'h-10 w-10' : 'h-11 w-11'}`}
        >
          <ChevronRight />
        </button>
      </div>

      {/* Weekday header */}
      {/* Sighted shorthand only: it sits outside the grid, where a row would be
          invalid, and every day button already announces its full date. */}
      <div className="grid grid-cols-7 mb-1" aria-hidden="true">
        {WEEKDAY_LABELS.map((w) => (
          <div
            key={w}
            className={`text-center text-xs font-medium uppercase tracking-wider ${accent.chroom} ${compact ? 'py-0.5' : 'py-1.5'}`}
          >
            {w}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div
        ref={gridRef}
        role="grid"
        aria-label={`Kies een datum in ${capitalize(MONTH_YEAR.format(view))}`}
        onKeyDown={onKeyDown}
        className="grid grid-cols-7 gap-0.5"
      >
        {weeks.map((week, wi) => (
        <div key={`w${wi}`} role="row" className="contents">
        {week.map((date, i) => {
          if (!date) return <div key={`b${wi}-${i}`} role="gridcell" aria-hidden="true" />;

          const selectable = ctx ? isDateSelectable(date, ctx) : false;
          const isSelected = selected != null && sameDay(date, selected);
          const struck = !selectable && isStruck(date, ctx);
          const isToday = sameDay(date, today);
          const isFocusDay = sameDay(date, focusDate);

          let stateClass: string;
          if (isSelected) {
            stateClass = accent.gekozen;
          } else if (selectable) {
            stateClass = accent.beschikbaar;
          } else if (struck) {
            stateClass = 'text-muted line-through decoration-muted/80 cursor-not-allowed';
          } else {
            stateClass = 'text-white/45 cursor-not-allowed';
          }

          return (
            <div key={toDateOnly(date)} role="gridcell" className="flex justify-center">
              <button
                type="button"
                data-date={toDateOnly(date)}
                tabIndex={isFocusDay ? 0 : -1}
                aria-label={formatDateLongNL(toDateOnly(date))}
                aria-disabled={!selectable}
                aria-selected={isSelected}
                onClick={() => select(date)}
                className={`relative grid place-items-center rounded-full tabular-nums transition-colors duration-150 focus-visible:outline focus-visible:outline-2 ${accent.focus} focus-visible:outline-offset-1 ${
                  compact ? 'h-10 w-10 text-sm' : 'h-11 w-11 text-base'
                } ${stateClass}`}
              >
                {date.getDate()}
                {isToday && !isSelected && (
                  <span
                    className={`absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${accent.vandaag}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          );
        })}
        </div>
        ))}
      </div>

      {/* Two visual codes carry meaning here and neither explained itself. In a
          quiet month almost every cell is dead, and the guest was left guessing
          whether the calendar had loaded at all. */}
      <p className={`text-muted leading-snug ${compact ? 'mt-2 text-xs' : 'mt-3 text-sm'}`}>
        Doorgestreept is gesloten. Gedimd is te snel of al bezet.
      </p>
    </div>
  );
}

function ChevronLeft() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
  );
}
function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
  );
}
