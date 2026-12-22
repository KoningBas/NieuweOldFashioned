import { describe, expect, it } from 'vitest';
import { FALLBACK_HOURS, compactHours, fullHours, isComplete, type DayHours } from './openingHours';

/** Every weekday closed, except the ones given as [weekday, start, end]. */
function week(...open: [number, string, string][]): DayHours[] {
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const hit = open.find(([day]) => day === weekday);
    return { weekday, is_available: hit !== undefined, start_time: hit?.[1] ?? '00:00:00', end_time: hit?.[2] ?? '00:00:00' };
  });
}

describe('fullHours', () => {
  it('gives each open day its own row and joins the closed Sunday and Monday', () => {
    expect(fullHours(FALLBACK_HOURS)).toEqual([
      { label: 'Dinsdag', time: '16:00 – 23:00' },
      { label: 'Woensdag', time: '16:00 – 00:00' },
      { label: 'Donderdag', time: '15:00 – 01:00' },
      { label: 'Vrijdag', time: '14:00 – 02:00' },
      { label: 'Zaterdag', time: '14:00 – 02:00' },
      { label: 'Zondag & Maandag', time: null },
    ]);
  });

  it('writes a longer closed run as a range and drops the seconds', () => {
    expect(fullHours(week([5, '18:00:00', '23:00:00'], [6, '18:00:00', '23:00:00']))).toEqual([
      { label: 'Dinsdag – Donderdag', time: null },
      { label: 'Vrijdag', time: '18:00 – 23:00' },
      { label: 'Zaterdag', time: '18:00 – 23:00' },
      { label: 'Zondag & Maandag', time: null },
    ]);
  });

  it('does not depend on the order of the rows', () => {
    expect(fullHours([...FALLBACK_HOURS].reverse())).toEqual(fullHours(FALLBACK_HOURS));
  });
});

describe('compactHours', () => {
  it('joins neighbouring days with the same hours', () => {
    expect(compactHours(FALLBACK_HOURS)).toEqual([
      { label: 'Dinsdag', time: '16:00–23:00' },
      { label: 'Woensdag', time: '16:00–00:00' },
      { label: 'Donderdag', time: '15:00–01:00' },
      { label: 'Vr – Za', time: '14:00–02:00' },
      { label: 'Zo – Ma', time: null },
    ]);
  });

  it('keeps equal hours apart when another day sits between them', () => {
    const rows = compactHours(week([2, '16:00', '23:00'], [3, '12:00', '23:00'], [4, '16:00', '23:00']));
    expect(rows.map((row) => row.label)).toEqual(['Dinsdag', 'Woensdag', 'Donderdag', 'Vr – Ma']);
  });
});

describe('isComplete', () => {
  it('needs all seven weekdays', () => {
    expect(isComplete(FALLBACK_HOURS)).toBe(true);
    expect(isComplete(FALLBACK_HOURS.slice(1))).toBe(false);
    expect(isComplete([])).toBe(false);
  });
});
