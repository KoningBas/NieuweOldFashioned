import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvailabilityContext } from '../lib/availability';
import { isDateSelectable } from '../lib/availability';
import { toDateOnly, parseDateOnly, formatDateLongNL } from '../lib/format';
import { addMonths, monthWeeks, moveDay, startOfMonth } from '../lib/calendar';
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
  /** Marks the day that takes the focus as invalid. */
  invalid?: boolean;
  /** Id of the text that says what is wrong. */
  describedBy?: string;
  /** Off when `ctx` is a guess: the legend promises that a circled day is free. */
  legend?: boolean;
}

// Below 640px seven days of 44px only fit without side padding, so there the
// calendar is a band: give it a wrapper that reaches the edges of its card.
const FRAME = 'border-y border-line bg-surface sm:rounded-card sm:border-x';

const WEEKDAY_LABELS = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];
const MONTH_YEAR = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });

function sameDay(a: Date, b: Date): boolean {
  return toDateOnly(a) === toDateOnly(b);
}
function sameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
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
      className={`${FRAME} ${props.compact ? 'min-h-[22rem]' : 'min-h-[25rem]'}`}
    />
  );
}

function MonthGrid({ value, onChange, ctx, compact = false, invalid = false, describedBy, legend = true }: Props) {
  const today = useMemo(() => new Date(), []);
  const selected = value ? parseDateOnly(value) : null;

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

  function onKeyDown(e: React.KeyboardEvent) {
    const next = moveDay(e.key, focusDate);
    if (next === null) return;
    e.preventDefault();
    moveFocus(next);
  }

  const monthName = capitalize(MONTH_YEAR.format(view));
  const monthButton = `grid h-11 w-11 place-items-center rounded-full text-muted transition-colors duration-base hover:bg-white/5 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent`;

  return (
    <div className={`${FRAME} select-none py-3 ${compact ? 'sm:px-3' : 'sm:px-4 md:p-5'}`}>
      {/* Month navigation */}
      <div className={`flex items-center justify-between ${compact ? 'mb-1' : 'mb-3'}`}>
        <button
          type="button"
          onClick={() => canGoPrev && showMonth(addMonths(view, -1))}
          disabled={!canGoPrev}
          aria-label="Vorige maand"
          className={monthButton}
        >
          <ChevronLeft />
        </button>
        <div aria-live="polite" className={`font-heading text-white tracking-wide ${compact ? 'text-base' : 'text-lg md:text-xl'}`}>
          {monthName}
        </div>
        <button
          type="button"
          onClick={() => showMonth(addMonths(view, 1))}
          aria-label="Volgende maand"
          className={monthButton}
        >
          <ChevronRight />
        </button>
      </div>

      {/* Sighted shorthand only: it sits outside the grid, where a row would be
          invalid, and every day button already announces its full date. */}
      <div className="mb-1 grid grid-cols-7" aria-hidden="true">
        {WEEKDAY_LABELS.map((w) => (
          <div key={w} className={`text-center text-sm font-medium uppercase tracking-wider text-muted ${compact ? 'py-0.5' : 'py-1.5'}`}>
            {w}
          </div>
        ))}
      </div>

      {/* Day grid. A role="grid" whose cells are not in rows is malformed to a
          screen reader; the row elements carry display:contents, so the layout
          stays seven columns. */}
      <div ref={gridRef} role="grid" aria-label={`Kies een datum in ${monthName}`} className="grid grid-cols-7 gap-y-0.5">
        {monthWeeks(view).map((week, wi) => (
          <div key={wi} role="row" className="contents">
            {week.map((date, i) => {
              if (!date) return <div key={`leeg-${i}`} role="gridcell" aria-hidden="true" />;

              const iso = toDateOnly(date);
              const selectable = ctx ? isDateSelectable(date, ctx) : false;
              const isSelected = selected !== null && sameDay(date, selected);
              const struck = !selectable && isStruck(date, ctx);
              const isToday = sameDay(date, today);
              const ownsFocus = sameDay(date, focusDate);

              // A shape for every state, not only a shade: filled, circled,
              // struck through, or a bare dimmed number.
              let look: string;
              if (isSelected) look = 'bg-gold font-semibold text-on-gold';
              else if (selectable) look = 'border border-field font-semibold text-white group-hover:bg-gold/15 group-hover:text-gold-light';
              else if (struck) look = 'text-muted line-through';
              else look = 'text-white/45';

              return (
                <button
                  key={iso}
                  type="button"
                  role="gridcell"
                  data-date={iso}
                  tabIndex={ownsFocus ? 0 : -1}
                  aria-label={formatDateLongNL(iso) + (struck ? ', gesloten' : '')}
                  aria-current={isToday ? 'date' : undefined}
                  aria-disabled={!selectable}
                  aria-selected={isSelected}
                  aria-invalid={(invalid && ownsFocus) || undefined}
                  aria-describedby={ownsFocus ? describedBy : undefined}
                  onClick={() => select(date)}
                  onKeyDown={onKeyDown}
                  className={`group aspect-square min-h-[44px] w-full justify-self-center rounded-full p-px tabular-nums ${
                    compact ? 'max-w-10 text-sm' : 'max-w-11 text-base'
                  } ${selectable ? '' : 'cursor-not-allowed'}`}
                >
                  <span className={`relative grid h-full w-full place-items-center rounded-full transition-colors duration-fast ${look}`}>
                    {date.getDate()}
                    {isToday && !isSelected && (
                      <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-gold-light" aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {legend && (
        <p className={`px-5 text-sm leading-snug text-prose sm:px-0 ${compact ? 'mt-2' : 'mt-3'}`}>
          Omcirkeld is vrij. Doorgestreept is gesloten. Gedimd is te snel of al bezet.
        </p>
      )}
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
