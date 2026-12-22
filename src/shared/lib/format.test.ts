import { describe, expect, it } from 'vitest';
import { formatEuro } from './format';

// Intl puts a non-breaking space after the euro sign, so an amount never wraps
// away from its symbol. Spelled out here because it looks like a normal space.
const NBSP = '\u00a0';

describe('formatEuro', () => {
  it.each([
    [8.5, `€${NBSP}8,50`],
    [1487.5, `€${NBSP}1.487,50`],
    [0.05, `€${NBSP}0,05`],
  ])('pads cents to two digits: %d', (value, expected) => {
    expect(formatEuro(value)).toBe(expected);
  });

  it.each([
    [1240, `€${NBSP}1.240`],
    [0, `€${NBSP}0`],
  ])('leaves the cents off a whole amount: %d', (value, expected) => {
    expect(formatEuro(value)).toBe(expected);
  });

  // 7.999 is not an integer, but it prints as one: no "€ 8,00".
  it('decides on the rounded amount', () => {
    expect(formatEuro(7.999)).toBe(`€${NBSP}8`);
    expect(formatEuro(1240.001)).toBe(`€${NBSP}1.240`);
  });

  it('keeps the sign on negative amounts', () => {
    expect(formatEuro(-12.5)).toBe(`€${NBSP}-12,50`);
  });
});
