import { describe, expect, it } from 'vitest';
import {
  allowedTransitions, attentionSignals, daysUntil, isArchived, isTransitionAllowed, isUpcoming, normalizeStatus,
  quoteAdvances,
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
  const settings = { nudge_new_days: 3, nudge_quote_days: 7 };
  const today = new Date(2026, 6, 18); // 18 juli 2026, local midnight

  const request = (over: Partial<Parameters<typeof attentionSignals>[0][number]> = {}) => ({
    id: 'r1', full_name: 'Marieke Jansen', event_type: 'Bruiloft',
    event_date: '2026-09-12', status: 'new' as const,
    created_at: '2026-07-13T10:00:00Z', cocktails_updated_at: null, ...over,
  });

  it('flags an unanswered request on the boundary day, not before', () => {
    const onBoundary = attentionSignals([request({ created_at: '2026-07-15T00:00:00' })], [], [], settings, today);
    expect(onBoundary).toHaveLength(1);
    expect(onBoundary[0].kind).toBe('unanswered');
    expect(onBoundary[0].title).toBe('Marieke Jansen, bruiloft');
    expect(onBoundary[0].date).toBe('12\u00a0sep');

    const tooFresh = attentionSignals([request({ created_at: '2026-07-16T00:00:00' })], [], [], settings, today);
    expect(tooFresh).toHaveLength(0);
  });

  it('asks for a packing list inside the week, and stays quiet outside it', () => {
    const soon = request({ status: 'booked', event_date: '2026-07-21', created_at: '2026-07-01T00:00:00' });
    const hit = attentionSignals([soon], [], [], settings, today);
    expect(hit).toHaveLength(1);
    expect(hit[0].kind).toBe('packing_missing');
    expect(hit[0].detail).toBe('over 3 dagen, nog geen paklijst');

    const later = request({ status: 'booked', event_date: '2026-07-26', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([later], [], [], settings, today)).toHaveLength(0);
  });

  it('still asks when the job is paid for — money does not pack a crate', () => {
    const paid = request({ status: 'paid', event_date: '2026-07-19', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([paid], [], [], settings, today)[0].kind).toBe('packing_missing');
  });

  it('says nothing about a job that has already happened', () => {
    const past = request({ status: 'booked', event_date: '2026-07-17', created_at: '2026-07-01T00:00:00' });
    expect(attentionSignals([past], [], [], settings, today)).toHaveLength(0);
  });

  it('flags a list built before the cocktail choice moved on', () => {
    const job = request({
      status: 'booked', event_date: '2026-07-21', created_at: '2026-07-01T00:00:00',
      cocktails_updated_at: '2026-07-17T12:00:00Z',
    });
    const lists = [{ request_id: 'r1', generated_at: '2026-07-16T12:00:00Z' }];
    const signals = attentionSignals([job], lists, [], settings, today);
    expect(signals).toHaveLength(1);
    expect(signals[0].kind).toBe('packing_stale');

    const fresh = [{ request_id: 'r1', generated_at: '2026-07-18T12:00:00Z' }];
    expect(attentionSignals([job], fresh, [], settings, today)).toHaveLength(0);
  });

  it('puts the most imminent crate above a request that has been waiting', () => {
    const waiting = request({ id: 'a', created_at: '2026-07-01T00:00:00' });
    const tomorrow = request({ id: 'b', status: 'booked', event_date: '2026-07-19', created_at: '2026-07-01T00:00:00' });
    const signals = attentionSignals([waiting, tomorrow], [], [], settings, today);
    expect(signals.map((s) => s.requestId)).toEqual(['b', 'a']);
  });
});

describe('attentionSignals: who it is about', () => {
  it.each(['Lars de Boer', 'Tom Hendriks-van der Woudenberg', 'Cher'])('names %s in full', (full_name) => {
    const [signal] = attentionSignals([{
      id: 'r1', full_name, event_type: 'Bruiloft', event_date: '2026-09-12', status: 'new',
      created_at: '2026-07-01T10:00:00', cocktails_updated_at: null,
    }], [], [], { nudge_new_days: 3, nudge_quote_days: 7 }, new Date(2026, 6, 18, 12));
    expect(signal.title).toBe(`${full_name}, bruiloft`);
  });
});

describe('attentionSignals: quote without an answer', () => {
  const settings = { nudge_new_days: 3, nudge_quote_days: 7 };
  const today = new Date(2026, 6, 18, 12);
  const request = (over: Partial<Parameters<typeof attentionSignals>[0][number]> = {}) => ({
    id: 'r1', full_name: 'Tom Mulder', event_type: 'Bruiloft', event_date: '2026-09-12',
    status: 'quoted' as const, created_at: '2026-07-01T10:00:00', cocktails_updated_at: null, ...over,
  });
  const sent = (sent_at: string, request_id = 'r1') => ({ request_id, status: 'sent' as const, sent_at });
  const kinds = (...args: [Parameters<typeof attentionSignals>[0], Parameters<typeof attentionSignals>[2]]) =>
    attentionSignals(args[0], [], args[1], settings, today).map((s) => s.kind);

  it('speaks up on the day the setting names, not before', () => {
    const [signal] = attentionSignals([request()], [], [sent('2026-07-11T12:00:00')], settings, today);
    expect(signal).toMatchObject({
      kind: 'quote_silent', detail: 'offerte ligt 7 dagen bij de klant', href: '/aanvragen/r1?tab=offerte',
    });
    expect(kinds([request()], [sent('2026-07-12T12:00:00')])).toEqual([]);
  });

  it('counts from the newest version', () => {
    expect(kinds([request()], [sent('2026-07-01T12:00:00'), sent('2026-07-16T12:00:00')])).toEqual([]);
  });

  it('stays quiet once answered, booked, past, or never sent', () => {
    const old = '2026-07-01T12:00:00';
    expect(kinds([request()], [{ request_id: 'r1', status: 'accepted', sent_at: old }])).toEqual([]);
    expect(kinds([request({ status: 'booked' })], [sent(old)])).toEqual([]);
    expect(kinds([request({ event_date: '2026-07-17' })], [sent(old)])).toEqual([]);
    expect(kinds([request()], [{ request_id: 'r1', status: 'sent', sent_at: null }])).toEqual([]);
  });

  it('comes after packing and after requests without any answer', () => {
    const requests = [
      request({ id: 'silent' }),
      request({ id: 'waiting', status: 'new', created_at: '2026-07-14T10:00:00' }),
      request({ id: 'packing', status: 'booked', event_date: '2026-07-20' }),
      request({ id: 'longer' }),
    ];
    const quotes = [sent('2026-07-10T10:00:00', 'silent'), sent('2026-06-01T10:00:00', 'longer')];
    expect(attentionSignals(requests, [], quotes, settings, today).map((s) => s.requestId))
      .toEqual(['packing', 'waiting', 'longer', 'silent']);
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

describe('quoteAdvances', () => {
  it.each(['new', 'reviewed', 'declined', 'cancelled'] as const)('sending a quote moves %s to quoted', (from) => {
    expect(quoteAdvances(from, 'quoted')).toBe(true);
  });

  it.each(['quoted', 'booked', 'confirmed', 'completed', 'invoiced', 'paid'] as const)('sending a quote leaves %s alone', (from) => {
    expect(quoteAdvances(from, 'quoted')).toBe(false);
  });

  it('an accepted quote books a request from any earlier step', () => {
    expect((['new', 'reviewed', 'quoted', 'declined', 'cancelled'] as const).every((from) => quoteAdvances(from, 'booked'))).toBe(true);
  });

  it('an accepted quote never moves a job back to booked', () => {
    expect((['booked', 'confirmed', 'completed', 'invoiced', 'paid'] as const).some((from) => quoteAdvances(from, 'booked'))).toBe(false);
  });
});
