// Building a packing list happens in three places: inside a request, on Vandaag
// and on Inpakken. One function, so the crate never depends on which screen you
// happened to be looking at.

import { supabase } from '../../shared/lib/supabase';
import { logActivity } from './activity';
import { unwrap } from './useLoad';
import { insertAllOnce, insertOnce, quickly, updateOnce } from './write';
import { buildPackingItems } from '../../shared/lib/packing';
import type {
  CocktailIngredient, PackingList, PackingListItem, PackingTemplateItem, QuoteRequest, RequestCocktail,
} from '../../shared/types/db';

type GenerateInput = Pick<QuoteRequest, 'id' | 'package_id' | 'guest_count' | 'cocktail_count'>;

export interface GenerateResult {
  list: PackingList;
  items: PackingListItem[];
  /** False when the lines are new but the list still carries its old time. */
  stamped: boolean;
}

/** What is stored after a failure. "both": the old and the new lines. */
export type Left = 'old' | 'both' | 'unknown';

export class PackingError extends Error {
  constructor(readonly left: Left, readonly cause: unknown) {
    super((cause as { message?: string } | null)?.message ?? 'Packing list not made');
  }
}

const bySort = (a: PackingListItem, b: PackingListItem) => a.sort_order - b.sort_order;

/**
 * Base kit + package template + the cocktails chosen for this job. An existing
 * list is rebuilt in place, so its ticks and hand-added lines are what you
 * lose; the request keeps one list.
 *
 * `existing` is what the screen knew. Without it a list that turns out to be
 * there already is returned as it is: nobody agreed to losing its ticks.
 *
 * The new lines are written before the old ones go. Whatever fails, there is
 * never a job without its list. Failures arrive as a PackingError.
 */
export async function generatePackingList(
  request: GenerateInput,
  existing: PackingList | null,
): Promise<GenerateResult> {
  const { found, old, drafts } = await read(request).catch((cause) => { throw new PackingError('old', cause); });
  if (!existing && found && old.length > 0) return { list: found, items: old.sort(bySort), stamped: true };

  const generatedAt = new Date().toISOString();
  let list: PackingList;
  try {
    list = found ?? await insertOnce<PackingList>('packing_lists', {
      id: crypto.randomUUID(), request_id: request.id, generated_at: generatedAt,
    });
  } catch (cause) {
    throw new PackingError('unknown', cause);
  }

  const fresh = drafts.map((d) => ({ ...d, id: crypto.randomUUID(), list_id: list.id }));
  const freshIds = fresh.map((i) => i.id);
  let items: PackingListItem[];
  try {
    items = await insertAllOnce<PackingListItem>('packing_list_items', fresh);
  } catch (cause) {
    const back = await takeBack(found
      ? supabase.from('packing_list_items').delete().in('id', freshIds)
      : supabase.from('packing_lists').delete().eq('id', list.id));
    throw new PackingError(back ? 'old' : 'unknown', cause);
  }

  if (old.length > 0) {
    const { error } = await supabase.from('packing_list_items').delete().in('id', old.map((i) => i.id));
    if (error) {
      // Look first: with the old lines gone after all, the new ones have to stay.
      const { data: now } = await supabase.from('packing_list_items').select('id').eq('list_id', list.id).abortSignal(quickly()).retry(false);
      if (!now) throw new PackingError('unknown', error);
      if (now.some((i) => old.some((o) => o.id === i.id))) {
        const back = freshIds.length === 0 || await takeBack(supabase.from('packing_list_items').delete().in('id', freshIds));
        throw new PackingError(back ? 'old' : 'both', error);
      }
    }
  }

  const stamped = !found || await updateOnce('packing_lists', list.id, { generated_at: generatedAt }) === 'stored';
  await logActivity(request.id, 'system', `Paklijst gemaakt (${drafts.length} regels)`);

  return { list: stamped ? { ...list, generated_at: generatedAt } : list, items: items.sort(bySort), stamped };
}

async function read(request: GenerateInput) {
  const chosen: Pick<RequestCocktail, 'cocktail_id' | 'planned_count'>[] = unwrap(await supabase
    .from('request_cocktails').select('cocktail_id, planned_count').eq('request_id', request.id)) ?? [];

  const [tplRes, ingRes, listRes] = await Promise.all([
    // Base kit (package_id null) plus this package's own template.
    supabase.from('packing_templates')
      .select('id, package_id, packing_template_items(*)')
      .or(`package_id.eq.${request.package_id},package_id.is.null`),
    chosen.length
      ? supabase.from('cocktail_ingredients').select('*').in('cocktail_id', chosen.map((c) => c.cocktail_id))
      : { data: [], error: null },
    supabase.from('packing_lists').select('*').eq('request_id', request.id).maybeSingle(),
  ]);
  const templateItems = (unwrap(tplRes) ?? [])
    .flatMap((t) => (t as { packing_template_items?: PackingTemplateItem[] }).packing_template_items ?? []);
  const ingredients: CocktailIngredient[] = unwrap(ingRes) ?? [];
  const found: PackingList | null = unwrap(listRes);
  const old: PackingListItem[] = found
    ? unwrap(await supabase.from('packing_list_items').select('*').eq('list_id', found.id)) ?? []
    : [];
  return {
    found, old,
    drafts: buildPackingItems(templateItems, chosen, ingredients, request.guest_count, request.cocktail_count),
  };
}

interface Step extends PromiseLike<{ error: unknown }> {
  abortSignal: (signal: AbortSignal) => PromiseLike<{ error: unknown }>;
}

/** Undoes a half-finished step. When that fails too there is nothing left to
 *  try; the next attempt cleans up. */
async function takeBack(step: Step): Promise<boolean> {
  const { error } = await step.abortSignal(quickly());
  if (error) console.error('Failed to undo a packing list step', error);
  return !error;
}
