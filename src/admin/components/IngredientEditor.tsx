// The recipe of a cocktail. The packing list multiplies each amount by the
// planned number of cocktails and keeps the unit: 45 ml for 200 cocktails is
// 9000 ml.

import { useEffect } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { CATEGORY_LABELS, CATEGORY_ORDER, PERISHABILITY_LABELS, PERISHABILITY_ORDER } from '../../shared/lib/packing';
import { formatNumber } from '../lib/numbers';
import { withEdits } from '../lib/saveState';
import { unwrap, useLoad } from '../lib/useLoad';
import { kindOf, useRows } from '../lib/useRows';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { List } from '../ui/List';
import { NumberField } from '../ui/NumberField';
import { SelectField } from '../ui/SelectField';
import { SkeletonList } from '../ui/Skeleton';
import { TextField } from '../ui/TextField';
import { EditableRow } from './EditableRow';
import { IconPlus } from './icons';
import type { CocktailIngredient } from '../../shared/types/db';

/** Null while what is typed is not an amount. */
type Row = Omit<CocktailIngredient, 'amount'> & { amount: number | null };

const UNITS: { value: CocktailIngredient['unit']; label: string }[] = [
  { value: 'ml', label: 'ml' }, { value: 'cl', label: 'cl' }, { value: 'g', label: 'gram' }, { value: 'st', label: 'stuks' },
];
const CATEGORIES = CATEGORY_ORDER.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));
const PERISHABILITIES = PERISHABILITY_ORDER.map((p) => ({ value: p, label: PERISHABILITY_LABELS[p] }));

interface Props {
  cocktailId: string;
  cocktailName: string;
  /** Tells the list behind this sheet how many ingredients there are now. */
  onCount?: (count: number) => void;
}

export function IngredientEditor({ cocktailId, cocktailName, onCount }: Props) {
  const key = `ingredienten-${cocktailId}`;
  const { data: rows, setData: setRows, error, loading, reload } = useLoad<Row[]>(async () =>
    withEdits<Row>(key, unwrap(await supabase.from('cocktail_ingredients').select('*').eq('cocktail_id', cocktailId).order('sort_order')) ?? []),
  [cocktailId]);

  const count = rows?.length;
  useEffect(() => {
    if (count !== undefined) onCount?.(count);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new count is news
  }, [count]);

  const edit = useRows<Row>({
    key, what: `recept van ${cocktailName}`, table: 'cocktail_ingredients', rows: rows ?? [], setRows,
  });

  if (error && !rows) return <ErrorState title="Het recept laden lukt niet" onRetry={() => void reload()} busy={loading} />;
  if (!rows) return <SkeletonList rows={5} />;

  const addButton = (
    <Button
      icon={IconPlus}
      busy={edit.adding}
      onClick={() => void edit.add(
        { cocktail_id: cocktailId, name: '', amount: 0, unit: 'ml', category: 'sterke_drank', perishability: 'houdbaar' },
        { amount: null },
      )}
    >
      Ingrediënt toevoegen
    </Button>
  );

  return (
    <div ref={edit.listRef} className="flex flex-col items-start gap-4">
      <p className="max-w-prose text-body text-prose">
        Vul in wat er in één cocktail gaat. De inkooplijst en de paklijst rekenen dat om naar het aantal cocktails van de klus.
      </p>
      {rows.length === 0 ? (
        <div className="w-full">
          <EmptyState title="Nog geen ingrediënten" action={addButton}>
            Zonder recept telt deze cocktail niet mee in de paklijst.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="w-full">
            <List label="Ingrediënten">
              {rows.map((row) => {
                const fresh = edit.isFresh(row.id);
                return (
                  <EditableRow
                    key={row.id}
                    name={row.name}
                    unnamed="Ingrediënt zonder naam"
                    meta={kindOf(row)}
                    amount={row.amount === null ? '' : `${formatNumber(row.amount)} ${row.unit}`}
                    basis="per cocktail"
                    problem={row.amount || fresh ? undefined : 'Hoeveelheid ontbreekt'}
                    open={edit.isOpen(row.id)}
                    onToggle={(open) => edit.toggle(row.id, open)}
                    onRemove={() => void edit.remove(row)}
                    fresh={fresh}
                  >
                    <TextField
                      label="Naam" autoComplete="off" className="sm:col-span-2"
                      value={row.name} onChange={(name) => edit.patch(row.id, { name })}
                    />
                    <NumberField
                      label={`Hoeveelheid per cocktail (${row.unit})`} decimals={2} min={0.01} autosaved showErrors={!fresh}
                      value={row.amount} onChange={(amount) => edit.patch(row.id, { amount })}
                    />
                    <SelectField label="Eenheid" options={UNITS} value={row.unit} onChange={(unit) => edit.patch(row.id, { unit })} />
                    <SelectField label="Categorie" options={CATEGORIES} value={row.category} onChange={(category) => edit.patch(row.id, { category })} />
                    <SelectField label="Houdbaarheid" options={PERISHABILITIES} value={row.perishability} onChange={(perishability) => edit.patch(row.id, { perishability })} />
                  </EditableRow>
                );
              })}
            </List>
          </div>
          {addButton}
        </>
      )}
    </div>
  );
}
