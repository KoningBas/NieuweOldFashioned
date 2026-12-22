import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServicePackage, ServiceSettings } from '../../../shared/types/db';
import { EMAIL, TELEFOON } from '../../../shared/lib/contact';
import {
  buildQuoteRequest, cocktailTotal, EMPTY_REQUEST, firstInvalidStep, validateStep,
  type Planning, type StepContext, type WizardState,
} from './wizard';

const BARTENDING = { id: 'bar', price_unit: 'per_cocktail', min_quantity: 50, price: 8.5 } as ServicePackage;
const WORKSHOP = { id: 'ws', price_unit: 'per_person', min_quantity: 15, price: 32 } as ServicePackage;

const SETTINGS = {
  min_cocktails: 50, max_guests: 200, booking_notice_hours: 72,
  cocktail_price: 8, workshop_price_per_person: 32,
  travel_fee_near: 50, travel_fee_far: 75, travel_near_km_limit: 10,
} as ServiceSettings;

// Open from Thursday to Saturday; 15 January is blocked and the 16th is booked.
const PLANNING: Planning = {
  availability: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    id: `${weekday}`, weekday, is_available: weekday >= 4, start_time: '18:00:00', end_time: '23:00:00',
  })),
  blockedDates: [{ id: 'b', blocked_date: '2027-01-15', reason: null, created_at: '' }],
  confirmedRequests: [{ status: 'confirmed', event_date: '2027-01-16' }],
  settings: SETTINGS,
};

const bartending: StepContext = { pkg: BARTENDING, planning: PLANNING };
const workshop: StepContext = { pkg: WORKSHOP, planning: PLANNING };

const FILLED: WizardState = {
  packageId: 'bar', eventType: 'Bruiloft',
  guestCount: '80', cocktailCount: '150', cocktailsPerGuest: '2',
  eventDate: '2027-01-14', eventTime: '19:00', eventCity: 'Rijssen', eventPostcode: '7461 BZ', distanceKm: 5,
  fullName: 'Test Persoon', email: 'test.persoon@example.com', phone: '0612345678', specialRequests: '',
};
const filled = (patch: Partial<WizardState> = {}): WizardState => ({ ...FILLED, ...patch });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('validateStep', () => {
  it.each([1, 2, 3, 4])('accepts a complete step %d', (step) => {
    expect(validateStep(step, filled(), bartending)).toEqual({});
    expect(validateStep(step, filled({ packageId: 'ws', guestCount: '20' }), workshop)).toEqual({});
  });

  it('names every empty field, step by step', () => {
    expect(Object.keys(validateStep(1, EMPTY_REQUEST, { pkg: null, planning: PLANNING }))).toEqual(['packageId', 'eventType']);
    expect(Object.keys(validateStep(2, EMPTY_REQUEST, bartending))).toEqual(['guestCount', 'cocktailCount']);
    expect(Object.keys(validateStep(2, EMPTY_REQUEST, workshop))).toEqual(['guestCount', 'cocktailsPerGuest']);
    expect(Object.keys(validateStep(3, EMPTY_REQUEST, bartending))).toEqual(['eventDate', 'eventCity', 'eventPostcode', 'eventTime']);
    expect(Object.keys(validateStep(4, EMPTY_REQUEST, bartending))).toEqual(['fullName', 'email', 'phone']);
  });

  it('treats spaces as empty', () => {
    expect(validateStep(1, filled({ eventType: '  ' }), bartending)).toHaveProperty('eventType');
    expect(validateStep(3, filled({ eventCity: ' ' }), bartending)).toHaveProperty('eventCity');
    expect(validateStep(4, filled({ fullName: ' ' }), bartending)).toHaveProperty('fullName');
  });

  it('refuses 0 guests, half a guest and a negative number', () => {
    for (const guestCount of ['0', '12.5', '-3']) {
      expect(validateStep(2, filled({ guestCount }), bartending)).toHaveProperty('guestCount');
    }
  });

  it('refuses 49 cocktails at a minimum of 50 and accepts 50', () => {
    expect(validateStep(2, filled({ cocktailCount: '49' }), bartending)).toEqual({
      cocktailCount: 'Minimaal 50 cocktails voor dit pakket.',
    });
    expect(validateStep(2, filled({ cocktailCount: '50' }), bartending)).toEqual({});
  });

  it('uses the highest of the two minimums, like the price calculation', () => {
    const planning = { ...PLANNING, settings: { ...SETTINGS, min_cocktails: 75 } };
    expect(validateStep(2, filled({ cocktailCount: '60' }), { pkg: BARTENDING, planning }).cocktailCount).toContain('75');
  });

  it('holds a workshop to 15 guests and 2 cocktails each', () => {
    expect(validateStep(2, filled({ guestCount: '14' }), workshop).guestCount).toContain('15');
    expect(validateStep(2, filled({ guestCount: '20', cocktailsPerGuest: '1' }), workshop)).toHaveProperty('cocktailsPerGuest');
  });

  it('names the guest maximum and how to reach us', () => {
    const { guestCount } = validateStep(2, filled({ guestCount: '201' }), bartending);
    expect(guestCount).toContain('200');
    expect(guestCount).toContain(EMAIL);
    expect(guestCount).toContain(TELEFOON);
    expect(validateStep(2, filled({ guestCount: '200' }), bartending)).toEqual({});
  });

  it('lets the maximum wait while the settings are not there', () => {
    expect(validateStep(2, filled({ guestCount: '201' }), { pkg: BARTENDING, planning: null })).toEqual({});
  });

  it.each([
    ['in the past', '2026-12-10'],
    ['within the notice', '2026-12-24'],
    ['on a closed weekday', '2027-01-12'],
    ['blocked by hand', '2027-01-15'],
    ['already booked', '2027-01-16'],
  ])('refuses a date %s', (_, eventDate) => {
    expect(Object.keys(validateStep(3, filled({ eventDate }), bartending))).toEqual(['eventDate']);
  });

  it('refuses any date while the availability is unknown', () => {
    expect(validateStep(3, filled(), { pkg: BARTENDING, planning: null })).toHaveProperty('eventDate');
  });

  it('refuses a broken email address or phone number', () => {
    for (const email of ['naam', 'naam@voorbeeld', 'naam@', 'mijn naam@voorbeeld.nl']) {
      expect(validateStep(4, filled({ email }), bartending)).toHaveProperty('email');
    }
    expect(validateStep(4, filled({ email: ' naam@voorbeeld.nl ' }), bartending)).toEqual({});
    expect(validateStep(4, filled({ phone: '0612' }), bartending)).toHaveProperty('phone');
    expect(validateStep(4, filled({ phone: '+49 (0)2562 123' }), bartending)).toEqual({});
  });
});

describe('firstInvalidStep', () => {
  it('finds the step to go back to', () => {
    expect(firstInvalidStep(filled(), bartending)).toBeNull();
    expect(firstInvalidStep(filled({ eventDate: '2027-01-15', email: '' }), bartending)).toBe(3);
    expect(firstInvalidStep(filled({ guestCount: '201' }), bartending)).toBe(2);
  });
});

describe('cocktailTotal', () => {
  it('multiplies by the guests only when the package counts per person', () => {
    expect(cocktailTotal('per_person', 20, 2)).toBe(40);
    expect(cocktailTotal('per_cocktail', 80, 150)).toBe(150);
  });
});

describe('buildQuoteRequest', () => {
  it('sends the total for a workshop and leaves its price per person alone', () => {
    const row = buildQuoteRequest(filled({ packageId: 'ws', guestCount: '20' }), WORKSHOP, SETTINGS);
    expect(row).toMatchObject({ package_id: 'ws', guest_count: 20, cocktail_count: 40, estimated_total: 690 }); // 20 x 32 + 50
  });

  it('sends the number of cocktails as typed for bartending', () => {
    const row = buildQuoteRequest(filled(), BARTENDING, SETTINGS);
    expect(row).toMatchObject({ package_id: 'bar', guest_count: 80, cocktail_count: 150, estimated_total: 1250 }); // 150 x 8 + 50
  });

  it('trims what was typed and sends null for an empty remark', () => {
    const row = buildQuoteRequest(filled({ fullName: ' Test Persoon ', specialRequests: '  ' }), BARTENDING, SETTINGS);
    expect(row.full_name).toBe('Test Persoon');
    expect(row.special_requests).toBeNull();
  });
});
