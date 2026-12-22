import type { AvailabilityContext } from '../../../shared/lib/availability';
import type { NewQuoteRequest } from '../../../shared/lib/data';
import type { PriceUnit, ServicePackage, ServiceSettings } from '../../../shared/types/db';
import { isDateSelectable } from '../../../shared/lib/availability';
import { EMAIL, TELEFOON } from '../../../shared/lib/contact';
import { parseDateOnly } from '../../../shared/lib/format';
import { computeQuote } from '../../../shared/lib/quote';

export const STEPS = ['Pakket', 'Aantallen', 'Datum\u00a0& locatie', 'Contact'];

export interface WizardState {
  packageId: string | null;
  eventType: string;
  /** Counts hold what was typed, so an emptied field stays empty instead of turning into 0. */
  guestCount: string;
  /** Bartending asks for a total, a workshop for a number per guest. Two fields,
   *  so 150 in total never becomes 150 each when the visitor switches package. */
  cocktailCount: string;
  cocktailsPerGuest: string;
  /** 'YYYY-MM-DD' */
  eventDate: string;
  eventTime: string;
  eventCity: string;
  eventPostcode: string;
  distanceKm: number;
  fullName: string;
  email: string;
  phone: string;
  specialRequests: string;
}

export const EMPTY_REQUEST: WizardState = {
  packageId: null,
  eventType: '',
  guestCount: '',
  cocktailCount: '',
  cocktailsPerGuest: '',
  eventDate: '',
  eventTime: '',
  eventCity: '',
  eventPostcode: '',
  distanceKm: 5,
  fullName: '',
  email: '',
  phone: '',
  specialRequests: '',
};

export type Planning = AvailabilityContext & { settings: ServiceSettings };

export interface StepContext {
  /** The chosen package; null when there is none yet. */
  pkg: ServicePackage | null;
  /** Free days and settings; null while they load or when that failed. */
  planning: Planning | null;
}

export type StepErrors = Partial<Record<keyof WizardState, string>>;

/** What every step component gets. */
export interface StepProps {
  state: WizardState;
  errors: StepErrors;
  onChange: (patch: Partial<WizardState>) => void;
}

// The workshops page promises the same: on location from 15 people, two cocktails each.
const WORKSHOP_MIN_GUESTS = 15;
export const WORKSHOP_MIN_COCKTAILS = 2;

export function minimumGuests(pkg: ServicePackage): number {
  return pkg.price_unit === 'per_person' ? Math.max(WORKSHOP_MIN_GUESTS, pkg.min_quantity) : 1;
}

/** The same minimum computeQuote() enforces, so a request that passes here can always be priced. */
export function minimumCocktails(pkg: ServicePackage, planning: Planning | null): number {
  return Math.max(pkg.min_quantity, planning?.settings.min_cocktails ?? 0);
}

const isWholeNumber = (value: string) => /^\d{1,5}$/.test(value.trim());

function guestError(value: string, pkg: ServicePackage, planning: Planning | null): string | undefined {
  const minimum = minimumGuests(pkg);
  const maximum = planning?.settings.max_guests;

  if (value.trim() === '') return 'Vul in hoeveel gasten je verwacht.';
  if (!isWholeNumber(value)) return 'Vul een heel getal in, bijvoorbeeld 80.';
  if (Number(value) < minimum) {
    return pkg.price_unit === 'per_person'
      ? `Een workshop op locatie kan vanaf ${minimum} gasten.`
      : 'Vul minimaal 1 gast in.';
  }
  if (maximum !== undefined && Number(value) > maximum) {
    return `Via dit formulier kun je tot en met ${maximum} gasten aanvragen. Verwacht je er meer? Mail ${EMAIL} of bel ${TELEFOON}.`;
  }
}

function cocktailError(value: string, minimum: number, tooFew: string): string | undefined {
  if (value.trim() === '') return `Vul in hoeveel cocktails je wilt, minimaal ${minimum}.`;
  if (!isWholeNumber(value)) return `Vul een heel getal in, minimaal ${minimum}.`;
  if (Number(value) < minimum) return tooFew;
}

function dateError(value: string, planning: Planning | null): string | undefined {
  if (planning === null) return 'Een datum kiezen kan zodra de vrije dagen geladen zijn.';
  if (value === '') return 'Kies een datum.';
  if (!isDateSelectable(parseDateOnly(value), planning)) return 'Deze datum is niet meer vrij. Kies een andere datum.';
}

function emailError(value: string): string | undefined {
  if (value.trim() === '') return 'Vul je e-mailadres in.';
  if (!/^\S+@\S+\.\S+$/.test(value.trim())) return 'Dit e-mailadres klopt niet. Schrijf het als naam@voorbeeld.nl.';
}

function phoneError(value: string): string | undefined {
  if (value.trim() === '') return 'Vul je telefoonnummer in.';
  if (value.replace(/\D/g, '').length < 8) return 'Dit telefoonnummer is te kort. Vul het hele nummer in.';
}

const required = (value: string, message: string) => (value.trim() === '' ? message : undefined);

function check(step: number, s: WizardState, { pkg, planning }: StepContext): StepErrors {
  switch (step) {
    case 1:
      return {
        packageId: pkg === null ? 'Kies een pakket.' : undefined,
        eventType: required(s.eventType, 'Vul in wat je viert of organiseert, bijvoorbeeld een bruiloft.'),
      };
    case 2: {
      if (pkg === null) return {};
      const guestCount = guestError(s.guestCount, pkg, planning);
      if (pkg.price_unit === 'per_person') {
        const tooFew = `Elke gast maakt minimaal ${WORKSHOP_MIN_COCKTAILS} cocktails.`;
        return { guestCount, cocktailsPerGuest: cocktailError(s.cocktailsPerGuest, WORKSHOP_MIN_COCKTAILS, tooFew) };
      }
      const minimum = minimumCocktails(pkg, planning);
      const tooFew = `Minimaal ${minimum} cocktails voor dit pakket.`;
      return { guestCount, cocktailCount: cocktailError(s.cocktailCount, minimum, tooFew) };
    }
    case 3:
      return {
        eventDate: dateError(s.eventDate, planning),
        eventCity: required(s.eventCity, 'Vul de plaats in.'),
        eventPostcode: required(s.eventPostcode, 'Vul de postcode in.'),
        eventTime: required(s.eventTime, 'Vul een begintijd in, bijvoorbeeld 19:00.'),
      };
    case 4:
      return {
        fullName: required(s.fullName, 'Vul je naam in.'),
        email: emailError(s.email),
        phone: phoneError(s.phone),
      };
    default:
      return {};
  }
}

/** What still has to change on this step, per field and in the order of the screen. Empty means it is done. */
export function validateStep(step: number, state: WizardState, ctx: StepContext): StepErrors {
  return Object.fromEntries(Object.entries(check(step, state, ctx)).filter(([, message]) => message !== undefined));
}

/** The step to go back to, or null when the whole request is in order. */
export function firstInvalidStep(state: WizardState, ctx: StepContext): number | null {
  const index = STEPS.findIndex((_, i) => Object.keys(validateStep(i + 1, state, ctx)).length > 0);
  return index === -1 ? null : index + 1;
}

/** `cocktail_count` is the total for the event: the packing list scales on it. */
export function cocktailTotal(unit: PriceUnit, guests: number, cocktails: number): number {
  return unit === 'per_person' ? guests * cocktails : cocktails;
}

/** The row to store for a request that passed every step. */
export function buildQuoteRequest(state: WizardState, pkg: ServicePackage, settings: ServiceSettings): NewQuoteRequest {
  const guestCount = Number(state.guestCount);
  const typed = Number(pkg.price_unit === 'per_person' ? state.cocktailsPerGuest : state.cocktailCount);
  const cocktailCount = cocktailTotal(pkg.price_unit, guestCount, typed);

  return {
    full_name: state.fullName.trim(),
    email: state.email.trim(),
    phone: state.phone.trim(),
    event_type: state.eventType.trim(),
    guest_count: guestCount,
    cocktail_count: cocktailCount,
    package_id: pkg.id,
    event_date: state.eventDate,
    event_time: state.eventTime || null,
    event_city: state.eventCity.trim(),
    event_postcode: state.eventPostcode.trim(),
    distance_km: state.distanceKm,
    // The visitor never sees this; the admin panel shows it as a first estimate.
    estimated_total: computeQuote(pkg, settings, { cocktailCount, guestCount, distanceKm: state.distanceKm }).total,
    special_requests: state.specialRequests.trim() || null,
  };
}
