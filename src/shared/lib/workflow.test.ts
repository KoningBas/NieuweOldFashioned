import { describe, expect, it } from 'vitest';
import {
  allowedTransitions, attentionSignals, daysUntil, isArchived, isTransitionAllowed, isUpcoming, normalizeStatus,
} from './workflow';
import { documentTotals, lineTotalIncl } from './money';

describe('normalizeStatus', () => {
  it('maps legacy confirmed to booked', () => {
    expect(normalizeStatus('confirmed')).toBe('booked');
    expect(normalizeStatus('booked')).toBe('booked');
    expect(normalizeStatus('new')).toBe('new');
  });
});

describe('allowedTransitions', () => {
  it('moves one step forward along the chain', () => {
    expect(allowedTransitions('new')).toContain('reviewed');
    expect(allowedTransitions('booked')).toContain('completed');
    expect(isTransitionAllowed('invoiced', 'paid')).toBe(true);
  });

  it('does not skip forward', () => {
    expect(isTransitionAllowed('new', 'booked')).toBe(false);
    expect(isTransitionAllowed('reviewed', 'completed')).toBe(false);
  });

  it('allows undoing backward along the chain', () => {
    expect(isTransitionAllowed('booked', 'quoted')).toBe(true);
    expect(isTransitionAllowed('completed', 'new')).toBe(true);
  });

  it('only declines while still a lead', () => {
    expect(isTransitionAllowed('quoted', 'declined')).toBe(true);
    expect(isTransitionAllowed('booked', 'declined')).toBe(false);
  });

  it('only cancels once booked and before paid', () => {
    expect(isTransitionAllowed('booked', 'cancelled')).toBe(true);
    expect(isTransitionAllowed('quoted', 'cancelled')).toBe(false);
    expect(isTransitionAllowed('paid', 'cancelled')).toBe(false);
  });

  it('treats paid as terminal apart from undo to invoiced', () => {
    expect(allowedTransitions('paid')).toEqual(['invoiced']);
  });

  it('reopens dead leads', () => {
    expect(allowedTransitions('declined')).toEqual(['new', 'reviewed', 'quoted']);
    expect(isTransitionAllowed('cancelled', 'quoted')).toBe(true);
  });

  it('handles legacy confirmed as booked', () => {
    expect(isTransitionAllowed('confirmed', 'completed')).toBe(true);
  });
});

describe('isArchived', () => {
  const today = '2026-07-18';

  it('keeps a paid job in view while its date is still ahead', () => {
    expect(isArchived({ status: 'paid', event_date: '2026-08-26' }, today)).toBe(false);
    expect(isUpcoming({ status: 'paid', event_date: '2026-08-26' }, today)).toBe(true);
  });

  it('keeps today in view and archives yesterday', () => {
    expect(isArchived({ status: 'booked', event_date: today }, today)).toBe(false);
    expect(isArchived({ status: 'booked', event_date: '2026-07-17' }, today)).toBe(true);
  });

  it('archives a job that was called off, however far away it is', () => {
    expect(isArchived({ status: 'declined', event_date: '2026-12-31' }, today)).toBe(true);
    expect(isArchived({ status: 'cancelled', event_date: '2026-12-31' }, today)).toBe(true);
  });

  it('reads legacy confirmed as booked', () => {
    expect(isUpcoming({ status: 'confirmed', event_date: '2026-07-19' }, today)).toBe(true);
  });
});

describe('daysUntil', () => {
  const today = new Date(2026, 6, 18, 22, 30); // late evening must not count as tomorrow

  it('counts calendar days, not elapsed hours', () => {
    expect(daysUntil('2026-07-18', today)).toBe(0);
    expect(daysUntil('2026-07-19', today)).toBe(1);
    expect(daysUntil('2026-07-17', today)).toBe(-1);
  });
});

describe('attentionSignals', () => {
  const settings = { nudge_new_days: 3 };
  const today = new Date(2026, 6, 18); // 18 juli 2026, local midnight

  const request = (over: Partial<Parameters<typeof attentionSignals>[0][number]> = {}) => ({
    id: 'r1', full_name: 'Marieke Jansen', event_type: 'Bruiloft',
    event_date: '2026-09-12', status: 'new' as const,
    created_at: '2026-07-13T10:00:00Z', cocktails_updated_at: null, ...over,
  });

  it('flags an unanswered request on the boundary day, not before', () => {
    const onBoundary = attentionSignals([request({ created_at: '2026-07-15T00:00:00' })], [], settings, today);
    expect(onBoundary).toHaveLength(1);
    expect(onBoundary[0].kind).toBe('unanswered');
    expect(onBoundary[0].title).toBe('Jansen, bruiloft 12 sep');

    const tooFresh = attentionSignals([request({ created_at: '2026-07-16T00:00:00' })], [], settings, today);
    expect(tooFresh).toHaveLength(0);
  });

  it('asks for a packing list inside the week, and stays quiet outside it', () => {
    const soon = request({ status: 'booked', event_date: '2026-07-21', created_at: '2026-07-01T00:00:00' });
    const hit = attentionSignals([soon], [], settings, today);
    expect(hit).toHaveLength(1);
    expect(hit[0].kind).toBe('packing_missing');
    expect(hit[0].detail).toBe('over 3 dagen, nog geen paklijst');

    const later = request({ status: 'booked', event_date: '2026-07-26', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([later], [], settings, today)).toHaveLength(0);
  });

  it('still asks when the job is paid for — money does not pack a crate', () => {
    const paid = request({ status: 'paid', event_date: '2026-07-19', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([paid], [], settings, today)[0].kind).toBe('packing_missing');
  });

  it('says nothing about a job that has already happened', () => {
    const past = request({ status: 'booked', event_date: '2026-07-17', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([past], [], settings, today)).toHaveLength(0);
  });

  it('flags a list built before the cocktail choice moved on', () => {
    const job = request({
      status: 'booked', event_date: '2026-07-21', created_at: '2026-07-01T00:00:00',
      cocktails_updated_at: '2026-07-17T12:00:00Z',
    });
    const lists = [{ request_id: 'r1', generated_at: '2026-07-16T12:00:00Z' }];
    const signals = attentionSignals([job], lists, settings, today);
    expect(signals).toHaveLength(1);
    expect(signals[0].kind).toBe('packing_stale');

    const fresh = [{ request_id: 'r1', generated_at: '2026-07-18T12:00:00Z' }];
    expect(attentionSignals([job], fresh, settings, today)).toHaveLength(0);
  });

  it('puts the most imminent crate above a request that has been waiting', () => {
    const waiting = request({ id: 'a', created_at: '2026-07-01T00:00:00' });
    const tomorrow = request({ id: 'b', status: 'booked', event_date: '2026-07-19', created_at: '2026-07-01T00:00:00' });
    const signals = attentionSignals([waiting, tomorrow], [], settings, today);
    expect(signals.map((s) => s.requestId)).toEqual(['b', 'a']);
  });
});

describe('documentTotals', () => {
  it('computes the VAT specification back from inclusive prices', () => {
    const { totalIncl, totalEx, totalVat, groups } = documentTotals([
      { quantity: 200, unit_price_incl: 8, vat_rate: 21 },
      { quantity: 1, unit_price_incl: 50, vat_rate: 21 },
    ]);
    expect(totalIncl).toBe(1650);
    expect(totalEx).toBe(1363.64);
    expect(totalVat).toBe(286.36);
    expect(groups).toHaveLength(1);
  });

  it('rounds on the group total so lines and totals stay consistent', () => {
    // 3 x 0.33 incl: per-line rounding would give 0.99; the group must too.
    const { totalIncl, totalEx, totalVat } = documentTotals([
      { quantity: 1, unit_price_incl: 0.33, vat_rate: 21 },
      { quantity: 1, unit_price_incl: 0.33, vat_rate: 21 },
      { quantity: 1, unit_price_incl: 0.33, vat_rate: 21 },
    ]);
    expect(totalIncl).toBe(0.99);
    expect(totalEx + totalVat).toBeCloseTo(totalIncl, 10);
  });

  it('splits per rate when rates differ', () => {
    const { groups, totalIncl } = documentTotals([
      { quantity: 10, unit_price_incl: 12.1, vat_rate: 21 },
      { quantity: 10, unit_price_incl: 10.9, vat_rate: 9 },
    ]);
    expect(groups.map((g) => g.rate)).toEqual([9, 21]);
    expect(totalIncl).toBe(230);
  });

  it('computes line totals in cents', () => {
    expect(lineTotalIncl({ quantity: 2.5, unit_price_incl: 3.333, vat_rate: 21 })).toBe(8.33);
  });
});
