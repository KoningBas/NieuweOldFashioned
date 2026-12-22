import type {
  Availability, BlockedDate, CocktailMenuItem, RequestSource, ServicePackage, ServiceSettings,
} from '../types/db';

/**
 * Loaded on first use. The client throws at import when its env vars are
 * missing, and the public pages are rendered at build time without them.
 */
const client = async () => (await import('./supabase')).supabase;

export async function fetchFeaturedPackages(): Promise<ServicePackage[]> {
  const { data, error } = await (await client())
    .from('service_packages')
    .select('*')
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchFeaturedCocktails(): Promise<CocktailMenuItem[]> {
  const { data, error } = await (await client())
    .from('cocktail_menu')
    .select('*')
    .eq('is_active', true)
    .eq('is_featured', true)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchServiceSettings(): Promise<ServiceSettings> {
  const { data, error } = await (await client()).from('service_settings').select('*').limit(1).single();
  if (error) throw error;
  return data;
}

// Minimal shape isDateSelectable() (src/shared/lib/availability.ts) needs to
// run its "one event per day" double-booking check: it only ever reads
// `.status` and `.event_date` off each entry. We deliberately do NOT fetch
// full QuoteRequest rows (full_name, email, phone, special_requests, ...) for
// the public availability check — quote_requests has no public select policy
// (see supabase/migrations/0001_init.sql), only a narrow view exposing
// confirmed event dates. `status` is synthesized as a literal here since
// every row the view returns is, by definition, already confirmed.
export interface ConfirmedEventDate {
  status: 'confirmed';
  event_date: string;
}

export async function fetchAvailabilityContext(): Promise<{
  availability: Availability[];
  blockedDates: BlockedDate[];
  confirmedRequests: ConfirmedEventDate[];
}> {
  const supabase = await client();
  const [availabilityRes, blockedRes, confirmedRes] = await Promise.all([
    supabase.from('availability').select('*'),
    supabase.from('blocked_dates').select('*'),
    supabase.from('public_confirmed_event_dates').select('event_date'),
  ]);
  if (availabilityRes.error) throw availabilityRes.error;
  if (blockedRes.error) throw blockedRes.error;
  if (confirmedRes.error) throw confirmedRes.error;
  return {
    availability: availabilityRes.data ?? [],
    blockedDates: blockedRes.data ?? [],
    confirmedRequests: (confirmedRes.data ?? []).map((r: { event_date: string }) => ({
      status: 'confirmed' as const,
      event_date: r.event_date,
    })),
  };
}

/** Regular opening hours, one row per weekday. */
export async function fetchOpeningHours(): Promise<Availability[]> {
  const { data, error } = await (await client()).from('availability').select('*');
  if (error) throw error;
  return data ?? [];
}

export interface NewQuoteRequest {
  /** Made in the browser: sending the same request again after a lost answer
   *  then cannot add a second row. Without it the database makes one. */
  id?: string;
  full_name: string;
  email: string;
  phone: string;
  event_type: string;
  guest_count: number;
  cocktail_count: number;
  package_id: string;
  event_date: string;
  event_time: string | null;
  event_city: string;
  event_postcode: string;
  distance_km: number;
  estimated_total: number;
  special_requests: string | null;
  /** Which form the request came from. Omitted for the locatie wizard, whose
   *  database default already says `wizard_locatie`. */
  source?: RequestSource;
  event_address?: string;
  arrangement?: 'Bites' | 'Streetfood' | null;
}

/** Every workshop package: the two bar arrangements plus the on-location one. */
export async function fetchWorkshopPackages(): Promise<ServicePackage[]> {
  const { data, error } = await (await client())
    .from('service_packages')
    .select('*')
    .eq('is_active', true)
    .eq('category', 'workshop');
  if (error) throw error;
  return data ?? [];
}

export async function submitQuoteRequest(payload: NewQuoteRequest): Promise<void> {
  const { error } = await (await client()).from('quote_requests').insert({ ...payload, status: 'new' });
  // 23505, already there: the first attempt did arrive.
  const arrivedBefore = payload.id !== undefined && error?.code === '23505';
  if (error && !arrivedBefore) throw error;
}
