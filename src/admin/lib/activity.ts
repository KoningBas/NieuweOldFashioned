import { supabase } from '../../shared/lib/supabase';
import type { ActivityKind, QuoteActivity } from '../../shared/types/db';
import type { ContactDraft } from './contactDrafts';
import { insertOnce } from './write';

/** Append a timeline entry. Returns false when the insert failed (for example
 *  when migration 0003 has not run yet); callers degrade gracefully. */
export async function logActivity(requestId: string, kind: ActivityKind, body: string): Promise<boolean> {
  const { error } = await supabase.from('quote_activity').insert({ request_id: requestId, kind, body });
  if (error) console.error('Failed to log activity', error);
  return !error;
}

/** Null when it is not stored. The same draft can be tried again. */
export async function saveContact(requestId: string, { id, kind, body }: ContactDraft): Promise<QuoteActivity | null> {
  try {
    return await insertOnce<QuoteActivity>('quote_activity', { id, request_id: requestId, kind, body: body.trim() });
  } catch (cause) {
    console.error('Failed to save contact', cause);
    return null;
  }
}
