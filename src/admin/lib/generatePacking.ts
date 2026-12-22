// Building a packing list happens in two places: inside a request, and straight
// from the Paklijsten overview. One function, so the crate never depends on
// which screen you happened to be looking at.

import { supabase } from '../../shared/lib/supabase';
import { logActivity } from './activity';
import { unwrap } from './useLoad';
import { buildPackingItems } from '../../shared/lib/packing';
import type {
  CocktailIngredient, PackingList, PackingListItem, PackingTemplateItem, QuoteRequest, RequestCocktail,
} from '../../shared/types/db';

type GenerateInput = Pick<QuoteRequest, 'id' | 'package_id' | 'guest_count' | 'cocktail_count'>;

export interface GenerateResult {
  list: PackingList;
  items: PackingListItem[];
}

/**
 * Base kit + package template + the cocktails chosen for this job. An existing
 * list is rebuilt in place, so its ticks and hand-added lines are what you
 * lose; the request keeps one list.
 *
 * The new lines are written before the old ones go. Whatever fails, there is
 * never a job without its list.
 */
export async function generatePackingList(
  request: GenerateInput,
  existing: PackingList | null,
): Promise<GenerateResult> {
  const chosen: Pick<RequestCocktail, 'cocktail_id' | 'planned_count'>[] = unwrap(await supabase
    .from('request_cocktails').select('cocktail_id, planned_count').eq('request_id', request.id)) ?? [];

  const [tplRes, ingRes, oldRes] = await Promise.all([
    // Base kit (package_id null) plus this package's own template.
    supabase.from('packing_templates')
      .select('id, package_id, packing_template_items(*)')
      .or(`package_id.eq.${request.package_id},package_id.is.null`),
    chosen.length
      ? supabase.from('cocktail_ingredients').select('*').in('cocktail_id', chosen.map((c) => c.cocktail_id))
      : { data: [], error: null },
    existing
      ? supabase.from('packing_list_items').select('id').eq('list_id', existing.id)
      : { data: [], error: null },
  ]);
  const templateItems = (unwrap(tplRes) ?? [])
    .flatMap((t) => (t as { packing_template_items?: PackingTemplateItem[] }).packing_template_items ?? []);
  const ingredients: CocktailIngredient[] = unwrap(ingRes) ?? [];
  const old: Pick<PackingListItem, 'id'>[] = unwrap(oldRes) ?? [];
  const drafts = buildPackingItems(
    templateItems, chosen, ingredients, request.guest_count, request.cocktail_count,
  );

  const generatedAt = new Date().toISOString();
  const list = existing ?? unwrap(await supabase.from('packing_lists')
    .insert({ request_id: request.id, generated_at: generatedAt })
    .select().single()) as PackingList;

  let items: PackingListItem[];
  try {
    items = drafts.length
      ? unwrap(await supabase.from('packing_list_items')
        .insert(drafts.map((d) => ({ ...d, list_id: list.id })))
        .select()) ?? []
      : [];
  } catch (cause) {
    if (!existing) await undoStep(supabase.from('packing_lists').delete().eq('id', list.id));
    throw cause;
  }

  if (existing) {
    if (old.length) {
      try {
        unwrap(await supabase.from('packing_list_items').delete().in('id', old.map((i) => i.id)));
      } catch (cause) {
        if (items.length) await undoStep(supabase.from('packing_list_items').delete().in('id', items.map((i) => i.id)));
        throw cause;
      }
    }
    unwrap(await supabase.from('packing_lists').update({ generated_at: generatedAt }).eq('id', list.id));
  }

  await logActivity(request.id, 'system', `Paklijst gemaakt (${drafts.length} regels)`);

  return {
    list: { ...list, generated_at: generatedAt },
    items: items.sort((a, b) => a.sort_order - b.sort_order),
  };
}

/** Takes a half-finished step back. When that fails too there is nothing left
 *  to try; the caller reports the first problem and loads what is there. */
async function undoStep(step: PromiseLike<{ error: unknown }>) {
  const { error } = await step;
  if (error) console.error('Failed to undo a packing list step', error);
}
