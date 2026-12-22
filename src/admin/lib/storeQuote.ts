// Making a quote takes two writes: the quote and its lines. This keeps them
// together, also when it takes more than one try, and keeps the stored total
// equal to the stored lines.

import { supabase } from '../../shared/lib/supabase';
import { documentTotals } from '../../shared/lib/money';
import type { Quote, QuoteLine } from '../../shared/types/db';
import { unwrap } from './useLoad';
import { insertAllOnce, insertOnce, quickly } from './write';

export interface QuoteWithLines {
  quote: Quote | null;
  lines: QuoteLine[];
}

/** A quote being made. It keeps its ids and number until it is stored, so a
 *  second try finishes the first one. */
export interface QuoteAttempt {
  id: string;
  number?: string;
  lineIds: string[];
}

const attempts = new Map<string, QuoteAttempt>();
/** Tried, but not known to be complete. */
const unfinished = new Set<string>();

export function attemptFor(requestId: string, version: number): QuoteAttempt {
  const key = `${requestId}:${version}`;
  const attempt = attempts.get(key) ?? { id: crypto.randomUUID(), lineIds: [] };
  attempts.set(key, attempt);
  return attempt;
}

const bySort = (a: QuoteLine, b: QuoteLine) => a.sort_order - b.sort_order;

/** Throws when it is not stored in full; call it again with the same attempt. */
export async function storeQuote(
  attempt: QuoteAttempt,
  quote: Pick<Quote, 'request_id' | 'quote_number' | 'version' | 'valid_until' | 'total_incl'>,
  lines: Omit<QuoteLine, 'id' | 'quote_id'>[],
): Promise<{ quote: Quote; lines: QuoteLine[] }> {
  if (lines.length > 0) unfinished.add(attempt.id);
  const created = await insertOnce<Quote>('quotes', { ...quote, id: attempt.id });
  let stored: QuoteLine[];
  try {
    stored = await insertAllOnce<QuoteLine>('quote_lines', lines.map((line, i) => ({
      ...line, id: attempt.lineIds[i] ??= crypto.randomUUID(), quote_id: created.id,
    })));
  } catch (cause) {
    // A quote without its lines is worse than none.
    const { error } = await supabase.from('quotes').delete().eq('id', created.id).abortSignal(quickly());
    if (error) console.error('Failed to remove a half-made quote', error);
    throw cause;
  }
  unfinished.delete(attempt.id);
  attempts.delete(`${quote.request_id}:${quote.version}`);
  return { quote: created, lines: stored.sort(bySort) };
}

/** The newest quote of a request. One that is only half made does not count:
 *  making it again completes it. */
export async function newestQuote(requestId: string): Promise<QuoteWithLines> {
  const quotes: Quote[] = unwrap(await supabase
    .from('quotes').select('*').eq('request_id', requestId).order('version', { ascending: false }).limit(2)) ?? [];
  for (const quote of quotes) {
    const lines: QuoteLine[] = unwrap(await supabase
      .from('quote_lines').select('*').eq('quote_id', quote.id).order('sort_order')) ?? [];
    if (lines.length > 0 || !unfinished.has(quote.id)) return { quote, lines };
  }
  return { quote: null, lines: [] };
}

/** What the stored lines add up to. */
export async function readQuoteTotal(quoteId: string): Promise<number> {
  return documentTotals(unwrap(await supabase
    .from('quote_lines').select('quantity, unit_price_incl, vat_rate').eq('quote_id', quoteId)) ?? []).totalIncl;
}

const running = new Map<string, Promise<unknown>>();

/** Reads the lines and does not take the total from the screen: a line can
 *  change in another tab, or after the screen is gone. One at a time per quote,
 *  so the last one to finish has seen every line. */
export function storeQuoteTotal(quoteId: string): Promise<string | null> {
  const run = (running.get(quoteId) ?? Promise.resolve()).then(async () => {
    try {
      unwrap(await supabase.from('quotes').update({ total_incl: await readQuoteTotal(quoteId) }).eq('id', quoteId));
      return null;
    } catch (cause) {
      console.error('Failed to save quote total', cause);
      return 'Offertetotaal opslaan lukt niet.';
    }
  });
  running.set(quoteId, run);
  void run.then(() => { if (running.get(quoteId) === run) running.delete(quoteId); });
  return run;
}
