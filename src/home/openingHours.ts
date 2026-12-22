// Fills the opening hours on the homepage (#oh-hours and #oh-hours-footer) from
// the availability table. The static rows in index.html are the fallback: on any
// error, or when a weekday is missing, they simply stay.
//
// Temporary: S1 turns the homepage into React and absorbs this file.

import type { Availability } from '../shared/types/db';

const FULL = ['Zondag', 'Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag'];
const SHORT = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
/** Tuesday first, so the closed Sunday and Monday end up together at the bottom. */
const ORDER = [2, 3, 4, 5, 6, 0, 1];

type ByDay = Record<number, Availability>;

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESCAPES[c]);
const hhmm = (s: string | null) => (s ?? '').slice(0, 5);

/** Consecutive days (in ORDER) that share a key become one row. */
function groupDays(byDay: ByDay, keyOf: (day: Availability) => string): number[][] {
  const runs: number[][] = [];
  let previous: string | null = null;
  for (const weekday of ORDER) {
    const key = keyOf(byDay[weekday]);
    if (key === previous) runs[runs.length - 1].push(weekday);
    else runs.push([weekday]);
    previous = key;
  }
  return runs;
}

function hoursKey(day: Availability): string {
  return day.is_available ? `${hhmm(day.start_time)}-${hhmm(day.end_time)}` : 'closed';
}

function closedLabel(run: number[]): string {
  if (run.length === 1) return FULL[run[0]];
  if (run.length === 2) return `${FULL[run[0]]} & ${FULL[run[1]]}`;
  return `${FULL[run[0]]} – ${FULL[run[run.length - 1]]}`;
}

function renderSection(byDay: ByDay): string {
  // Only closed days are merged here; every open day keeps its own row.
  const runs = groupDays(byDay, (day) => (day.is_available ? `open-${day.weekday}` : 'closed'));
  return runs
    .map((run, index) => {
      const day = byDay[run[0]];
      const border = index === runs.length - 1 ? '' : ' style="border-bottom:1px solid rgb(var(--c-ink) / 0.07);"';
      const label = day.is_available ? FULL[run[0]] : closedLabel(run);
      const value = day.is_available
        ? `<span class="font-body text-base text-white">${esc(`${hhmm(day.start_time)} – ${hhmm(day.end_time)}`)}</span>`
        : '<span class="font-body text-base text-muted">Gesloten</span>';
      return `<div class="flex justify-between items-center py-2.5"${border}><span class="font-body text-base text-prose">${esc(label)}</span>${value}</div>`;
    })
    .join('');
}

function renderFooter(byDay: ByDay): string {
  return groupDays(byDay, hoursKey)
    .map((run) => {
      const day = byDay[run[0]];
      const label = run.length === 1 ? FULL[run[0]] : `${SHORT[run[0]]} – ${SHORT[run[run.length - 1]]}`;
      const value = day.is_available
        ? `<span class="font-body text-base text-prose">${esc(`${hhmm(day.start_time)}–${hhmm(day.end_time)}`)}</span>`
        : '<span class="font-body text-base text-muted">Gesloten</span>';
      return `<div class="flex justify-between gap-4"><span class="font-body text-base text-muted">${esc(label)}</span>${value}</div>`;
    })
    .join('');
}

function fill(id: string, html: string) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

async function showLiveHours() {
  try {
    // Dynamic, because the module throws when the env vars are missing.
    const { supabase } = await import('../shared/lib/supabase');
    const { data, error } = await supabase.from('availability').select('*');
    if (error || !data) return;
    const byDay: ByDay = {};
    for (const row of data as Availability[]) byDay[row.weekday] = row;
    if (ORDER.some((weekday) => !byDay[weekday])) return;
    fill('oh-hours', renderSection(byDay));
    fill('oh-hours-footer', renderFooter(byDay));
  } catch {
    // The static rows are the fallback.
  }
}

void showLiveHours();
