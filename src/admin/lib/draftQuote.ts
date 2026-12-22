// A quote that has left never changes. Everything that writes lines or a total
// goes through here: it looks at the stored status right before the write, and
// one step at a time per quote, so nothing slips in behind "verstuurd".
//
// The database has no rule for this. A phone and a laptop can still cross each
// other between the look and the write. The total only lands on a draft, so
// that is noticed right after, and the change is taken back.

import { supabase } from '../../shared/lib/supabase';
import { formatEuro } from '../../shared/lib/format';
import { documentTotals } from '../../shared/lib/money';
import type { Quote, QuoteLine } from '../../shared/types/db';
import { logActivity } from './activity';
import { unwrap } from './useLoad';
import { insertOnce, isStored, removeOnce, updateOnce } from './write';

export class NotADraft extends Error {
  /** `left`: the change got in and could not be taken back. */
  constructor(readonly left = false) {
    super('The quote is not a draft any more');
  }
}

const turns = new Map<string, Promise<unknown>>();

function inTurn<T>(quoteId: string, step: () => Promise<T>): Promise<T> {
  const run = (turns.get(quoteId) ?? Promise.resolve()).then(step);
  const settled = run.catch(() => {});
  turns.set(quoteId, settled);
  void settled.then(() => { if (turns.get(quoteId) === settled) turns.delete(quoteId); });
  return run;
}

/** A quote that is not there passes: there is nothing to protect. */
export async function requireDraft(quoteId: string) {
  const quote = unwrap(await supabase.from('quotes').select('status').eq('id', quoteId).maybeSingle());
  if (quote && quote.status !== 'draft') throw new NotADraft();
}

async function readLines(quoteId: string): Promise<QuoteLine[]> {
  return unwrap(await supabase.from('quote_lines').select('*').eq('quote_id', quoteId)) ?? [];
}

/** Reads the lines and does not take the total from the screen: a line can
 *  change in another tab, or after the screen is gone. */
async function writeTotal(quoteId: string): Promise<'stored' | 'equal' | 'refused'> {
  const total = documentTotals(await readLines(quoteId)).totalIncl;
  const hit = unwrap(await supabase.from('quotes')
    .update({ total_incl: total }).eq('id', quoteId).eq('status', 'draft').select('id')) ?? [];
  if (hit.length > 0) return 'stored';
  const quote = unwrap(await supabase.from('quotes').select('total_incl').eq('id', quoteId).maybeSingle());
  return !quote || quote.total_incl === total ? 'equal' : 'refused';
}

interface Change {
  write: () => Promise<void>;
  /** True when it worked. */
  takeBack: () => Promise<boolean>;
  /** The total shows whether it went along with the quote. */
  countsInTotal: boolean;
}

async function change(quoteId: string, { write, takeBack, countsInTotal }: Change): Promise<{ totalStored: boolean }> {
  await requireDraft(quoteId);
  await write();
  let total: Awaited<ReturnType<typeof writeTotal>>;
  try {
    total = await writeTotal(quoteId);
  } catch (cause) {
    console.error('Failed to save quote total', cause);
    return { totalStored: false };
  }
  if (total === 'refused' || (total === 'equal' && !countsInTotal)) throw new NotADraft(!await takeBack());
  return { totalStored: true };
}

/** Throws when it is not stored in full; trying again is safe. */
export const updateLine = (quoteId: string, id: string, edit: Partial<QuoteLine>) => inTurn(quoteId, async () => {
  const before = (await readLines(quoteId)).find((l) => l.id === id);
  // Deleted in another tab.
  if (!before) { await requireDraft(quoteId); return; }
  const old = Object.fromEntries(Object.keys(edit).map((k) => [k, before[k as keyof QuoteLine]]));
  const { totalStored } = await change(quoteId, {
    write: async () => {
      if (await updateOnce('quote_lines', id, edit) !== 'stored') throw new Error('Offerteregel opslaan lukt niet.');
    },
    takeBack: async () => await updateOnce('quote_lines', id, old) === 'stored',
    countsInTotal: 'quantity' in edit || 'unit_price_incl' in edit,
  });
  if (!totalStored) throw new Error('Offertetotaal opslaan lukt niet.');
});

/** Without its total stored, call storeQuoteTotal until that works. */
export const addLine = (line: QuoteLine) => inTurn(line.quote_id, () => change(line.quote_id, {
  write: async () => { await insertOnce('quote_lines', { ...line }); },
  takeBack: async () => (await removeOnce('quote_lines', line.id)).gone,
  countsInTotal: line.quantity * line.unit_price_incl !== 0,
}));

/** As addLine. */
export const removeLine = (line: QuoteLine) => inTurn(line.quote_id, () => change(line.quote_id, {
  write: async () => {
    if (!(await removeOnce('quote_lines', line.id)).gone) throw new Error('Line not removed');
  },
  takeBack: () => insertOnce('quote_lines', { ...line }).then(() => true, () => false),
  countsInTotal: line.quantity * line.unit_price_incl !== 0,
}));

export const storeQuoteTotal = (quoteId: string) => inTurn(quoteId, async () => {
  if (await writeTotal(quoteId) === 'refused') throw new NotADraft();
});

const tried = new Map<string, Partial<Quote>>();

/** Moves on from the status on the screen, never from another one. Gives what
 *  is stored, or null when the quote had already moved. */
export async function moveQuote(id: string, from: Quote['status'], patch: Partial<Quote>): Promise<Partial<Quote> | null> {
  const { data, error } = await supabase.from('quotes').update(patch).eq('id', id).eq('status', from).select('id');
  if (!error && data.length > 0) return patch;
  // It can be there already, also from an earlier try whose answer got lost.
  const earlier = tried.get(id);
  if (await isStored('quotes', id, patch)) return patch;
  if (earlier && await isStored('quotes', id, earlier)) return earlier;
  tried.set(id, patch);
  if (error) throw error;
  return null;
}

const FIELDS = ['description', 'quantity', 'unit', 'unit_price_incl', 'vat_rate'] as const;
const sameLines = (a: QuoteLine[], b: QuoteLine[]) => a.length === b.length
  && a.every((x) => b.some((y) => x.id === y.id && FIELDS.every((f) => x[f] === y[f])));

/** Sends what is on the screen, or nothing: null when the stored lines differ. */
export const sendQuote = (quote: Quote, shown: QuoteLine[]) => inTurn(quote.id, async () => {
  const lines = await readLines(quote.id);
  if (!sameLines(lines, shown)) {
    await requireDraft(quote.id);
    return null;
  }
  const sent = await moveQuote(quote.id, 'draft', {
    status: 'sent', sent_at: new Date().toISOString(), total_incl: documentTotals(lines).totalIncl,
  });
  if (!sent) throw new NotADraft();
  return sent;
});

const sentText = (number: string, amount: string) => `Offerte ${number} gemarkeerd als verstuurd (${amount})`;

export const logSent = (quote: Quote, total: number) =>
  logActivity(quote.request_id, 'system', sentText(quote.quote_number, formatEuro(total)));

/** The amount in that line of the timeline. */
export function sentAmount(text: string): number | null {
  const amount = /\(€\s*(-?[\d.]+(?:,\d+)?)\)$/.exec(text)?.[1];
  return amount ? Number(amount.replace(/\./g, '').replace(',', '.')) : null;
}

/** What the quote was sent for, as far as anything still knows. The timeline
 *  goes first: a later change of the quote does not reach it. */
export async function readSentAmount(quote: Quote): Promise<number | null> {
  if (quote.status === 'draft') return null;
  const { data, error } = await supabase.from('quote_activity').select('body')
    .eq('request_id', quote.request_id).eq('kind', 'system')
    // Versions share a number; this one's line is younger than the version.
    .gte('created_at', quote.created_at)
    .like('body', sentText(quote.quote_number, '%'))
    .order('created_at', { ascending: false }).limit(1);
  if (error) console.error('Failed to look up the sent amount', error);
  return sentAmount(data?.[0]?.body ?? '') ?? quote.total_incl;
}
