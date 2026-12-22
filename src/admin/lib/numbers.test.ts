import { describe, expect, it } from 'vitest';
import { formatNumber, numberText, readNumber } from './numbers';

describe('readNumber', () => {
  it('reads a comma and a dot as decimal sign', () => {
    expect(readNumber('8,50', { decimals: 2 }).value).toBe(8.5);
    expect(readNumber('8.5', { decimals: 2 }).value).toBe(8.5);
    expect(readNumber(',5', { decimals: 2 }).value).toBe(0.5);
    expect(readNumber(' € 8,50 ', { decimals: 2 }).value).toBe(8.5);
  });

  it('reads dots between thousands', () => {
    expect(readNumber('1.250').value).toBe(1250);
    expect(readNumber('1.250,75', { decimals: 2 }).value).toBe(1250.75);
    expect(readNumber('1.250', { decimals: 3 }).value).toBe(1.25);
    expect(readNumber('0.125', { decimals: 3 }).value).toBe(0.125);
  });

  it('never turns empty or invalid text into a number', () => {
    for (const text of ['', '   ', '-', ',', 'acht', '8,5,0', '1.2,5', '1e3', 'NaN']) {
      const { value, error } = readNumber(text, { decimals: 2 });
      expect(value, text).toBeNull();
      expect(error, text).toBeTruthy();
    }
  });

  it('keeps a real zero, and refuses what falls outside the limits', () => {
    expect(readNumber('0').value).toBe(0);
    expect(readNumber('-1').error).toBe('Vul 0 of meer in.');
    expect(readNumber('0', { min: 1 }).error).toBe('Vul 1 of meer in.');
    expect(readNumber('101', { max: 100 }).error).toBe('Vul 100 of minder in.');
  });

  it('says so when there are too many decimals', () => {
    expect(readNumber('2,5').error).toBe('Vul een heel getal in.');
    expect(readNumber('2,0').value).toBe(2);
    expect(readNumber('8,505', { decimals: 2 }).error).toBe('Gebruik hooguit 2 cijfers achter de komma.');
  });
});

describe('writing numbers', () => {
  it('gives money two decimals or none', () => {
    expect(numberText(8.5, true)).toBe('8,50');
    expect(numberText(8, true)).toBe('8');
    expect(numberText(1.5)).toBe('1,5');
    expect(numberText(null)).toBe('');
    expect(formatNumber(1250.5)).toBe('1.250,5');
  });
});
