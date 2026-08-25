// Building a packing list happens in two places: inside a request, and straight
// from the Paklijsten overview. One function, so the crate never depends on
// which screen you happened to be looking at.

import { supabase } from '../../shared/lib/supabase';
import { logActivity } from './activity';
import { buildPackingItems } from '../../shared/lib/packing';
import type {
  CocktailIngredient, PackingList, PackingListItem, PackingTemplateItem, QuoteRequest,
} from '../../shared/types/db';

type GenerateInput = Pick<QuoteRequest, 'id' | 'package_id' | 'guest_count' | 'cocktail_count'>;

export interface GenerateResult {
  list: PackingList;
  items: PackingListItem[];
}

/**
 * Base kit + package template + the cocktails chosen for this job, written to
 * a fresh set of rows. An existing list is rebuilt in place so its checkmarks
 * are the only thing lost — the request keeps one list, forever.
 */
export async function generatePackingList(
  request: GenerateInput,
  existing: PackingList | null,
): Promise<GenerateResult> {
  const { data: rc } = await supabase
    .from('request_cocktails').select('*').eq('request_id', request.id);
  const chosen = (rc ?? []).map((row) => ({
    cocktail_id: row.cocktail_id as string,
    planned_count: row.planned_count as number,
  }));

  const [tplRes, ingRes] = await Promise.all([
    // Base kit (package_id null) plus this package's own template.
    supabase.from('packing_templates')
      .select('id, package_id, packing_template_items(*)')
      .or(`package_id.eq.${request.package_id},package_id.is.null`),
    chosen.length
      ? supabase.from('cocktail_ingredients').select('*').in('cocktail_id', chosen.map((c) => c.cocktail_id))
      : Promise.resolve({ data: [] as CocktailIngredient[] }),
  ]);

  const templateItems = (tplRes.data ?? [])
    .flatMap((t) => (t as { packing_template_items?: PackingTemplateItem[] }).packing_template_items ?? []);
  const drafts = buildPackingItems(
    templateItems,
    chosen,
    (ingRes.data ?? []) as CocktailIngredient[],
    request.guest_count,
    request.cocktail_count,
  );

  const generatedAt = new Date().toISOString();
  let list: PackingList;
  if (existing) {
    list = existing;
    await supabase.from('packing_list_items').delete().eq('list_id', list.id);
    await supabase.from('packing_lists').update({ generated_at: generatedAt }).eq('id', list.id);
    // Keep the local copy in step, otherwise the list keeps reading as stale.
    list = { ...list, generated_at: generatedAt };
  } else {
    const { data: created, error } = await supabase.from('packing_lists')
      .insert({ request_id: request.id, generated_at: generatedAt })
      .select().single();
    if (error || !created) throw error ?? new Error('Paklijst aanmaken mislukt');
    list = created;
  }

  const { data: inserted, error: itemErr } = await supabase.from('packing_list_items')
    .insert(drafts.map((d) => ({ ...d, list_id: list.id })))
    .select();
  if (itemErr) throw itemErr;

  await logActivity(request.id, 'system', `Paklijst gegenereerd (${drafts.length} regels)`);

  return {
    list,
    items: (inserted ?? []).sort((a, b) => a.sort_order - b.sort_order),
  };
}
