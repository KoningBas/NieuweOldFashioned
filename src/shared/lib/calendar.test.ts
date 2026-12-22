import { describe, expect, it } from 'vitest';
import { monthWeeks, moveDay } from './calendar';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe('monthWeeks', () => {
  it('starts the week on Monday', () => {
    // 1 January 2027 is a Friday, 1 February 2027 a Monday, 1 August 2027 a Sunday.
    expect(monthWeeks(day(2027, 1, 1))[0].map((d) => d?.getDate() ?? null)).toEqual([null, null, null, null, 1, 2, 3]);
    expect(monthWeeks(day(2027, 2, 1))[0][0]).toEqual(day(2027, 2, 1));
    expect(monthWeeks(day(2027, 8, 1))[0].map((d) => d?.getDate() ?? null)).toEqual([null, null, null, null, null, null, 1]);
  });

  it('holds every day of the month once', () => {
    expect(monthWeeks(day(2027, 1, 1)).flat().filter(Boolean)).toHaveLength(31);
  });
});

describe('moveDay', () => {
  const thursday = day(2027, 1, 14);

  it.each([
    ['ArrowLeft', day(2027, 1, 13)],
    ['ArrowRight', day(2027, 1, 15)],
    ['ArrowUp', day(2027, 1, 7)],
    ['ArrowDown', day(2027, 1, 21)],
    ['Home', day(2027, 1, 11)],
    ['End', day(2027, 1, 17)],
    ['PageUp', day(2026, 12, 14)],
    ['PageDown', day(2027, 2, 14)],
  ])('%s', (key, expected) => {
    expect(moveDay(key, thursday)).toEqual(expected);
  });

  it('keeps Home and End on Sunday inside the week that ends there', () => {
    expect(moveDay('Home', day(2027, 1, 17))).toEqual(day(2027, 1, 11));
    expect(moveDay('End', day(2027, 1, 17))).toEqual(day(2027, 1, 17));
  });

  it('does not skip a short month', () => {
    expect(moveDay('PageDown', day(2027, 1, 31))).toEqual(day(2027, 2, 28));
  });

  it('ignores other keys', () => {
    expect(moveDay('Tab', thursday)).toBeNull();
  });
});
