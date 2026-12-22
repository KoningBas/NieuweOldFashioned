// Which cocktails get poured at this job, and how many of each. The shopping
// list uses the same sums as the packing list, so the numbers match.

import { useMemo, useRef } from 'react';
import { supabase } from '../../../shared/lib/supabase';
import { planChanges, spreadEvenly, type Plan } from '../../lib/cocktailPlan';
import { formatNumber } from '../../lib/numbers';
import { unsavedValue, useAutosave } from '../../lib/saveState';
import { unwrap, useLoad } from '../../lib/useLoad';
import { useNumberDrafts } from '../../lib/useNumberDrafts';
import { useUnsavedForm } from '../../lib/useUnsavedForm';
import { IconGlass } from '../../components/icons';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { Facts } from '../../ui/Facts';
import { List } from '../../ui/List';
import { NumberField } from '../../ui/NumberField';
import { SkeletonList } from '../../ui/Skeleton';
import { StickyBar } from '../../ui/StickyBar';
import { useToast } from '../../ui/Toast';
import {
  aggregateIngredients, CATEGORY_LABELS, CATEGORY_ORDER, SHOPPING_CATEGORIES,
} from '../../../shared/lib/packing';
import type { CocktailIngredient, CocktailMenuItem, QuoteRequest, RequestCocktail } from '../../../shared/types/db';

interface Props {
  request: QuoteRequest;
  /** The packing list compares this moment with its own. */
  onSaved: (at: string) => void;
}

interface Loaded {
  menu: CocktailMenuItem[];
  ingredients: CocktailIngredient[];
  plan: Plan;
}

const NO_PLAN: Plan = {};

export function CocktailsTab({ request, onSaved }: Props) {
  const toast = useToast();
  const drafts = useNumberDrafts();
  useUnsavedForm(drafts.any);
  const key = `cocktailkeuze-${request.id}`;
  /** The cocktails that have, or may have, a row in the database. */
  const stored = useRef(new Set<string>());

  const { data, error, loading, reload, setData } = useLoad<Loaded>(async () => {
    const [menuRes, chosenRes] = await Promise.all([
      supabase.from('cocktail_menu').select('*').eq('is_active', true),
      supabase.from('request_cocktails').select('*').eq('request_id', request.id),
    ]);
    const active: CocktailMenuItem[] = unwrap(menuRes) ?? [];
    const chosen: RequestCocktail[] = unwrap(chosenRes) ?? [];

    // Chosen for this job and taken off the menu since: still poured here.
    const missing = chosen.map((c) => c.cocktail_id).filter((id) => !active.some((c) => c.id === id));
    const retired: CocktailMenuItem[] = missing.length
      ? unwrap(await supabase.from('cocktail_menu').select('*').in('id', missing)) ?? []
      : [];
    const menu = [...active, ...retired].sort((a, b) => a.name.localeCompare(b.name, 'nl'));
    const ingredients: CocktailIngredient[] = menu.length
      ? unwrap(await supabase.from('cocktail_ingredients').select('*').in('cocktail_id', menu.map((c) => c.id))) ?? []
      : [];

    stored.current = new Set(chosen.map((c) => c.cocktail_id));
    const plan = unsavedValue<Plan>(key) ?? Object.fromEntries(chosen.map((c) => [c.cocktail_id, c.planned_count]));
    reset(plan);
    return { menu, ingredients, plan };
  }, [request.id]);

  const plan = data?.plan ?? NO_PLAN;
  const setPlan = (next: Plan) => setData((d) => ({ ...d, plan: next }));

  const { reset, write: storePlan } = useAutosave({
    key,
    what: `cocktails van ${request.full_name}`,
    value: plan,
    enabled: data !== null,
    save: async (next) => {
      const { write, remove } = planChanges(stored.current, next);
      try {
        if (write.length > 0) {
          // Before the write: an answer that gets lost does not mean it failed.
          write.forEach((row) => stored.current.add(row.cocktail_id));
          unwrap(await supabase.from('request_cocktails').upsert(
            write.map((row) => ({ ...row, request_id: request.id })),
            { onConflict: 'request_id,cocktail_id' },
          ));
        }
        if (remove.length > 0) {
          unwrap(await supabase.from('request_cocktails').delete().eq('request_id', request.id).in('cocktail_id', remove));
          remove.forEach((id) => stored.current.delete(id));
        }
        // Without this the packing list would not know it is behind.
        const at = new Date().toISOString();
        unwrap(await supabase.from('quote_requests').update({ cocktails_updated_at: at }).eq('id', request.id));
        onSaved(at);
        return null;
      } catch (cause) {
        console.error('Failed to save cocktail choice', cause);
        return 'Cocktails opslaan lukt niet.';
      }
    },
  });

  const chosen = useMemo(() => planChanges([], plan).write, [plan]);
  const total = chosen.reduce((sum, c) => sum + c.planned_count, 0);
  // A workshop request may carry no number: then there is nothing to divide.
  const wanted = request.cocktail_count;
  const difference = total - wanted;

  // Drink, mixers and fresh goods. Glasses and ice come out of the crate.
  const shopping = useMemo(() => {
    const rows = aggregateIngredients(chosen, data?.ingredients ?? []);
    return CATEGORY_ORDER
      .filter((category) => SHOPPING_CATEGORIES.includes(category))
      .map((category) => ({ category, rows: rows.filter((r) => r.category === category) }))
      .filter((group) => group.rows.length > 0);
  }, [chosen, data]);

  if (!data) {
    return error
      ? <ErrorState title="Cocktails laden lukt niet" onRetry={() => void reload()} busy={loading} />
      : <SkeletonList rows={4} />;
  }

  if (data.menu.length === 0) {
    return (
      <EmptyState title="Er staat niets op de kaart" icon={IconGlass} action={<Button to="/cocktails">Naar de cocktailkaart</Button>}>
        Zet op de cocktailkaart eerst een cocktail aan. Daarna kies je hier wat je op deze klus schenkt.
      </EmptyState>
    );
  }

  function spread() {
    const before = plan;
    const ids = chosen.length > 0 ? chosen.map((c) => c.cocktail_id) : data!.menu.filter((c) => c.is_active).map((c) => c.id);
    if (ids.length === 0) return;
    drafts.clear();
    setPlan({ ...plan, ...spreadEvenly(wanted, ids) });
    toast.undo(
      ids.length === 1 ? 'Alles op één cocktail gezet' : `${wanted} cocktails verdeeld over ${ids.length} soorten`,
      () => { drafts.clear(); setPlan(before); storePlan(before); },
    );
  }

  return (
    <div className="grid gap-8 xl:grid-cols-2 xl:gap-12">
      <section aria-labelledby="cocktailkeuze" className="min-w-0">
        <h2 id="cocktailkeuze" className="sr-only">Cocktails kiezen</h2>
        <StickyBar className="-mt-3 mb-4 xl:static xl:mx-0 xl:mt-0 xl:border-b-0 xl:px-0 xl:pt-0">
          <div className="flex items-center justify-between gap-4">
            <p role="status" className="text-body text-ink">
              {wanted > 0 ? `${total} van ${wanted} verdeeld` : `${total} gekozen`}
              <span className={`block text-small ${wanted > 0 && difference === 0 ? 'text-ok' : 'text-muted'}`}>
                {wanted === 0 ? 'Geen aantal aangevraagd'
                  : difference === 0 ? 'Precies goed' : difference > 0 ? `${difference} te veel` : `Nog ${-difference} te gaan`}
              </span>
            </p>
            {wanted > 0 && <Button onClick={spread}>Verdeel gelijk</Button>}
          </div>
        </StickyBar>
        <List label="Cocktails">
          {data.menu.map((c) => (
            <li key={c.id} className="flex items-start gap-4 border-b border-line px-4 py-2 last:border-b-0">
              <span className="min-w-0 flex-1 self-center break-words">
                <span className={`block text-body ${plan[c.id] > 0 ? 'font-medium text-ink' : 'text-prose'}`}>{c.name}</span>
                <span className="block text-small text-muted"><Facts items={[c.category, !c.is_active && 'niet meer op de kaart']} /></span>
              </span>
              <NumberField
                label={`Aantal ${c.name}`}
                hideLabel
                autosaved
                className="w-28 shrink-0 [&_input]:text-right"
                value={drafts.show(c.id, plan[c.id] ?? 0)}
                onChange={(n) => drafts.take(c.id, n, (count) => setPlan({ ...plan, [c.id]: count }))}
              />
            </li>
          ))}
        </List>
      </section>

      <section aria-labelledby="boodschappen" className="min-w-0">
        <h2 id="boodschappen" className="text-title">Boodschappen</h2>
        <p className="mb-4 mt-1 text-body text-prose">
          Drank, mixers en vers voor deze cocktails. Glazen, ijs en materiaal staan op de paklijst.
        </p>
        {shopping.length === 0 ? (
          <EmptyState title={total === 0 ? 'Nog geen cocktails gekozen' : 'Geen ingrediënten bekend'}>
            {total === 0
              ? 'Vul in hoeveel je van elke cocktail schenkt, dan staat hier wat je nodig hebt.'
              : 'Vul de ingrediënten van deze cocktails aan op de cocktailkaart.'}
          </EmptyState>
        ) : (
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-1">
            {shopping.map((group) => (
              <div key={group.category} className="min-w-0">
                <h3 className="mb-1 text-body font-medium text-prose">{CATEGORY_LABELS[group.category]}</h3>
                <ul>
                  {group.rows.map((row) => (
                    <li key={`${row.name}-${row.unit}`} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-body text-ink">
                      <span className="min-w-0 break-words">{row.name}</span>
                      <span className="shrink-0">{formatNumber(row.quantity)} {row.unit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
