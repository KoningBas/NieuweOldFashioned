import { describe, expect, it } from 'vitest';
import { planChanges, spreadEvenly } from './cocktailPlan';

describe('spreadEvenly', () => {
  it('gives the remainder to the first ones, so the sum is exact', () => {
    expect(spreadEvenly(200, ['a', 'b', 'c'])).toEqual({ a: 67, b: 67, c: 66 });
  });
  it('does nothing without cocktails', () => {
    expect(spreadEvenly(200, [])).toEqual({});
  });
  it('leaves out who would get nothing when there are more cocktails than drinks', () => {
    expect(spreadEvenly(2, ['a', 'b', 'c'])).toEqual({ a: 1, b: 1, c: 0 });
  });
});

describe('planChanges', () => {
  it('writes what is chosen and removes only what was stored and is not chosen any more', () => {
    expect(planChanges(['a', 'b'], { a: 40, b: 0, c: 10, d: 0 })).toEqual({
      write: [{ cocktail_id: 'a', planned_count: 40 }, { cocktail_id: 'c', planned_count: 10 }],
      remove: ['b'],
    });
  });
  it('removes everything when nothing is chosen', () => {
    expect(planChanges(['a'], {})).toEqual({ write: [], remove: ['a'] });
  });
});
