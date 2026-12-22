import { useCallback, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { AutosaveSheet } from '../components/AutosaveSheet';
import { IngredientEditor } from '../components/IngredientEditor';
import { FieldGroup, ItemSheet } from '../components/ItemSheet';
import { RemoveDialog } from '../components/RemoveDialog';
import { IconPlus, IconTrash } from '../components/icons';
import { AdminLayout } from '../layout/AdminLayout';
import { catchFocus, pageTitle } from '../lib/focus';
import { SaveStatusProvider } from '../lib/saveState';
import { unwrap, useLoad } from '../lib/useLoad';
import { insertOnce, updateOnce } from '../lib/write';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { List, ListRow } from '../ui/List';
import { SaveIndicator } from '../ui/SaveIndicator';
import { SkeletonList } from '../ui/Skeleton';
import { Switch } from '../ui/Switch';
import { TextArea } from '../ui/TextArea';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';
import type { CocktailMenuItem } from '../../shared/types/db';

type Form = Omit<CocktailMenuItem, 'id' | 'created_at'>;

interface Item extends CocktailMenuItem {
  ingredients: number;
}

const EMPTY: Form = { name: '', description: '', category: '', is_featured: false, is_active: true };

const formOf = (c: CocktailMenuItem): Form => ({
  name: c.name, description: c.description, category: c.category, is_featured: c.is_featured, is_active: c.is_active,
});

const byName = (list: Item[]) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'nl'));

async function load(): Promise<Item[]> {
  const rows = unwrap(await supabase.from('cocktail_menu').select('*, cocktail_ingredients(id)')) ?? [];
  return byName(rows.map(({ cocktail_ingredients, ...item }) => ({ ...item, ingredients: cocktail_ingredients.length })));
}

export function CocktailMenu() {
  return (
    <SaveStatusProvider>
      <CocktailScreen />
      <SaveIndicator />
    </SaveStatusProvider>
  );
}

function CocktailScreen() {
  const toast = useToast();
  const { data: cocktails, setData: setCocktails, error, loading, reload } = useLoad(load, []);

  /** Null is a new cocktail; undefined is no form. */
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const [form, setForm] = useState<Form>(EMPTY);
  const [baseline, setBaseline] = useState<Form>(EMPTY);
  /** Stays the same while the form is open, so saving twice still adds one. */
  const [newId, setNewId] = useState('');
  const [tried, setTried] = useState(false);
  const opener = useRef<HTMLElement>(null);
  const [removing, setRemoving] = useState(false);
  const [recipe, setRecipe] = useState<Item | null>(null);

  function openForm(item: Item | null) {
    const next = item ? formOf(item) : EMPTY;
    setForm(next);
    setBaseline(next);
    setTried(false);
    opener.current = document.activeElement as HTMLElement;
    setNewId(crypto.randomUUID());
    setEditing(item);
  }
  const set = (values: Partial<Form>) => setForm((f) => ({ ...f, ...values }));
  const missing = (value: string, message: string) => (tried && !value.trim() ? message : null);

  async function save() {
    setTried(true);
    if (!form.name.trim() || !form.description.trim() || !form.category.trim()) return 'invalid';

    let saved: CocktailMenuItem;
    try {
      if (!editing) saved = await insertOnce<CocktailMenuItem>('cocktail_menu', { ...form, id: newId });
      else if (await updateOnce('cocktail_menu', editing.id, form) === 'stored') saved = { ...editing, ...form } as CocktailMenuItem;
      else throw new Error('Not stored');
    } catch (cause) {
      console.error('Failed to save cocktail', cause);
      // The list behind the form shows what is stored.
      void reload();
      return 'failed';
    }
    setCocktails((all) => byName(editing
      ? all.map((c) => (c.id === saved.id ? { ...c, ...saved } : c))
      : [...all, { ...saved, ingredients: 0 }]));
    setEditing(undefined);
    toast.success(editing ? `${saved.name} opgeslagen` : `${saved.name} toegevoegd`);
    return 'saved';
  }

  function removed(outcome: 'deleted' | 'archived') {
    if (!editing) return;
    setCocktails((all) => (outcome === 'deleted'
      ? all.filter((c) => c.id !== editing.id)
      : all.map((c) => (c.id === editing.id ? { ...c, is_active: false } : c))));
    setRemoving(false);
    setEditing(undefined);
    toast.success(outcome === 'deleted' ? `${editing.name} verwijderd` : `${editing.name} staat op inactief`);
    // Both dialogs close at once, and the row may be gone.
    catchFocus(() => (opener.current?.isConnected ? opener.current : pageTitle()));
  }

  const recipeId = recipe?.id;
  const countIngredients = useCallback((ingredients: number) => {
    setCocktails((all) => all.map((c) => (c.id === recipeId ? { ...c, ingredients } : c)));
  }, [recipeId, setCocktails]);
  const closeRecipe = useCallback(() => setRecipe(null), []);

  return (
    <AdminLayout
      title="Cocktailkaart"
      actions={<Button variant="primary" icon={IconPlus} onClick={() => openForm(null)} disabled={!cocktails}>Nieuwe cocktail</Button>}
    >
      <div className="flex max-w-4xl flex-col gap-4">
        <p className="max-w-prose text-body text-prose">
          Kies een cocktail om de gegevens te wijzigen. Met het recept rekent de paklijst uit wat je inkoopt.
        </p>
        {error && !cocktails ? (
          <ErrorState title="Cocktailkaart laden lukt niet" onRetry={() => void reload()} busy={loading} />
        ) : !cocktails ? <SkeletonList rows={5} /> : cocktails.length === 0 ? (
          <EmptyState title="Nog geen cocktails" action={<Button icon={IconPlus} onClick={() => openForm(null)}>Nieuwe cocktail</Button>}>
            Zet je cocktails hier neer, dan kun je ze bij een klus kiezen.
          </EmptyState>
        ) : (
          <List label="Cocktails">
            {cocktails.map((item) => (
              <ListRow
                key={item.id}
                title={item.name}
                onClick={() => openForm(item)}
                meta={(
                  <>
                    {item.description}
                    <Facts items={[
                      item.ingredients === 0
                        ? <span className="text-danger">Nog geen recept</span>
                        : `${item.ingredients} ${item.ingredients === 1 ? 'ingrediënt' : 'ingrediënten'}`,
                      item.category,
                    ]} />
                  </>
                )}
                trailing={(item.is_featured || !item.is_active) && (
                  <span className="flex flex-wrap gap-2">
                    {!item.is_active && <Badge>Inactief</Badge>}
                    {item.is_featured && <Badge tone="gold">Uitgelicht</Badge>}
                  </span>
                )}
                actions={<Button onClick={() => setRecipe(item)} aria-label={`Recept van ${item.name}`}>Recept</Button>}
              />
            ))}
          </List>
        )}
      </div>

      <ItemSheet
        open={editing !== undefined}
        title={editing ? editing.name : 'Nieuwe cocktail'}
        what="deze cocktail"
        dirty={JSON.stringify(form) !== JSON.stringify(baseline)}
        onSave={save}
        onClose={() => setEditing(undefined)}
      >
        <FieldGroup title="Gegevens">
          <TextField
            label="Naam" required autoComplete="off" value={form.name} onChange={(name) => set({ name })}
            error={missing(form.name, 'Geef de cocktail een naam.')}
          />
          <TextArea
            label="Omschrijving" required value={form.description} onChange={(description) => set({ description })}
            error={missing(form.description, 'Vertel kort wat erin zit.')}
          />
          <TextField
            label="Categorie" required autoComplete="off" autoCapitalize="none" value={form.category} onChange={(category) => set({ category })}
            error={missing(form.category, 'Vul een categorie in, bijvoorbeeld klassiek.')}
          />
        </FieldGroup>
        <FieldGroup title="Zichtbaarheid">
          <Switch
            label="Actief op de kaart" description="Je kunt hem kiezen bij een klus."
            checked={form.is_active} onChange={(is_active) => set({ is_active })}
          />
          <Switch
            label="Uitgelicht" description="Een markering in deze lijst. De site toont hem niet apart."
            checked={form.is_featured} onChange={(is_featured) => set({ is_featured })}
          />
        </FieldGroup>
        {editing && (
          <Button variant="danger" icon={IconTrash} className="self-start" onClick={() => setRemoving(true)}>Cocktail verwijderen</Button>
        )}
      </ItemSheet>

      <RemoveDialog
        table="cocktail_menu"
        target={removing && editing ? { id: editing.id, name: editing.name, is_active: editing.is_active } : null}
        onCancel={() => setRemoving(false)}
        onDone={removed}
      />

      <AutosaveSheet open={recipe !== null} title={`Recept ${recipe?.name ?? ''}`} onClose={closeRecipe}>
        {recipe && <IngredientEditor cocktailId={recipe.id} cocktailName={recipe.name} onCount={countIngredients} />}
      </AutosaveSheet>
    </AdminLayout>
  );
}
