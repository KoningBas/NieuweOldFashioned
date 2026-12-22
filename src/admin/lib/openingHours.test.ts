import { describe, expect, it } from 'vitest';
import { closesAfterMidnight, hoursProblem } from './openingHours';

describe('hoursProblem', () => {
  it('accepts an evening, also one that ends at or after midnight', () => {
    expect(hoursProblem('18:00', '23:00')).toBeNull();
    expect(hoursProblem('16:00', '00:00')).toBeNull();
    expect(hoursProblem('18:00', '01:00')).toBeNull();
    expect(closesAfterMidnight('16:00', '00:00')).toBe(true);
    expect(closesAfterMidnight('18:00', '23:00')).toBe(false);
  });

  it('refuses an end that is not after the start', () => {
    expect(hoursProblem('18:00', '17:00')?.end).toBeTruthy();
    expect(hoursProblem('18:00', '18:00')?.end).toBeTruthy();
  });

  it('refuses an empty time', () => {
    expect(hoursProblem('', '23:00')).toEqual({ start: 'Vul een tijd in.' });
    expect(hoursProblem('18:00', '')).toEqual({ end: 'Vul een tijd in.' });
  });
});
