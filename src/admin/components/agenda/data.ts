import { supabase } from '../../../shared/lib/supabase';
import type { BlockedDate, QuoteRequest } from '../../../shared/types/db';
import { unwrap } from '../../lib/useLoad';
import type { Day } from './days';

/** Only what the agenda shows: the rest of a customer's data stays put. */
const COLUMNS =
  'id, full_name, email, phone, event_type, guest_count, package_id, event_date, event_time, event_city, estimated_total, special_requests, status';

export type AgendaEvent = Pick<
  QuoteRequest,
  | 'id' | 'full_name' | 'email' | 'phone' | 'event_type' | 'guest_count' | 'package_id' | 'event_date'
  | 'event_time' | 'event_city' | 'estimated_total' | 'special_requests' | 'status'
>;

export type AgendaDay = Day<AgendaEvent>;

export interface AgendaData {
  requests: AgendaEvent[];
  blocked: BlockedDate[];
  packageNames: Map<string, string>;
  /** Weekdays that are off in the opening hours, 0 is Sunday. */
  closedWeekdays: Set<number>;
}

// All or nothing: without the blocked days or the opening hours the grid would
// call a day free that is not.
export async function loadAgenda(): Promise<AgendaData> {
  const [requests, blocked, packages, hours] = await Promise.all([
    // Newest first: the API stops at a thousand rows, and that should cost old
    // jobs and not the coming ones.
    supabase.from('quote_requests').select(COLUMNS).order('event_date', { ascending: false }),
    supabase.from('blocked_dates').select('*').order('blocked_date', { ascending: false }),
    supabase.from('service_packages').select('id, package_name'),
    supabase.from('availability').select('weekday, is_available'),
  ]);
  return {
    requests: (unwrap(requests) ?? []) as AgendaEvent[],
    blocked: unwrap(blocked) ?? [],
    packageNames: new Map((unwrap(packages) ?? []).map((p) => [p.id as string, p.package_name as string])),
    closedWeekdays: new Set((unwrap(hours) ?? []).filter((h) => !h.is_available).map((h) => h.weekday as number)),
  };
}
