// The packing list every job starts with. A package row carries a rule instead
// of a number, so one list serves twelve guests and two hundred; the example
// runs the same sum as the real packing list.
//
// The base kit is the exception: it goes into the van on every job, so its
// amounts are fixed and there is no example to work out.

import { useEffect, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import {
  CATEGORY_LABELS, CATEGORY_ORDER, PERISHABILITY_LABELS, PERISHABILITY_ORDER, scaleTemplateItem,
} from '../../shared/lib/packing';
import { formatNumber } from '../lib/numbers';
import { withEdits } from '../lib/saveState';
import { unwrap, useLoad, type SetData } from '../lib/useLoad';
import { kindOf, useRows } from '../lib/useRows';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { List } from '../ui/List';
import { NumberField } from '../ui/NumberField';
import { SelectField } from '../ui/SelectField';
import { SkeletonList } from '../ui/Skeleton';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';
import { EditableRow } from './EditableRow';
import { IconPlus } from './icons';
import type { PackingTemplate, PackingTemplateItem, ScaleBasis } from '../../shared/types/db';

/** Null while what is typed is not an amount. */
type Row = Omit<PackingTemplateItem, 'scale_factor'> & { scale_factor: number | null };

const keyOf = (template: PackingTemplate) => `sjabloon-${template.id}`;

const SCALES: { value: ScaleBasis; label: string }[] = [
  { value: 'fixed', label: 'Vast aantal' },
  { value: 'per_guest', label: 'Per gast' },
  { value: 'per_cocktail', label: 'Per cocktail' },
];
const PER: Record<ScaleBasis, string> = { fixed: '', per_guest: ' per gast', per_cocktail: ' per cocktail' };
const CATEGORIES = CATEGORY_ORDER.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }));
const PERISHABILITIES = PERISHABILITY_ORDER.map((p) => ({ value: p, label: PERISHABILITY_LABELS[p] }));

interface Props {
  /** Null addresses the base kit: the one list every job on location uses. */
  packageId: string | null;
  packageName: string;
  /** Tells the list behind this sheet how many rows there are now. */
  onCount?: (count: number) => void;
}

interface Loaded {
  template: PackingTemplate | null;
  rows: Row[];
}

export function PackingTemplateEditor({ packageId, packageName, onCount }: Props) {
  const isBase = packageId === null;
  const toast = useToast();
  const [creating, setCreating] = useState(false);

  const { data, setData, error, loading, reload } = useLoad<Loaded>(async () => {
    const query = supabase.from('packing_templates').select('*');
    const template: PackingTemplate | null = unwrap(await (
      packageId === null ? query.is('package_id', null) : query.eq('package_id', packageId)
    ).limit(1).maybeSingle());
    if (!template) return { template, rows: [] };
    return {
      template,
      rows: withEdits<Row>(keyOf(template), unwrap(await supabase
        .from('packing_template_items').select('*').eq('template_id', template.id).order('sort_order')) ?? []),
    };
  }, [packageId]);

  const count = data?.rows.length;
  useEffect(() => {
    if (count !== undefined) onCount?.(count);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new count is news
  }, [count]);

  async function create() {
    setCreating(true);
    const { data: template, error: failed } = await supabase.from('packing_templates')
      .insert({ package_id: packageId, name: isBase ? packageName : `Basislijst ${packageName}` })
      .select().single();
    setCreating(false);
    if (failed || !template) {
      console.error('Failed to create packing template', failed);
      toast.error('Aanmaken lukt niet. Probeer het opnieuw.');
      return;
    }
    setData({ template, rows: [] });
  }

  if (error && !data) {
    return (
      <ErrorState
        title={isBase ? 'De basisuitrusting laden lukt niet' : 'De paklijst laden lukt niet'}
        onRetry={() => void reload()}
        busy={loading}
      />
    );
  }
  if (!data) return <SkeletonList rows={6} />;

  if (!data.template) {
    return (
      <EmptyState
        title={isBase ? 'Nog geen basisuitrusting' : 'Nog geen standaardpaklijst'}
        action={<Button variant="primary" busy={creating} onClick={() => void create()}>{isBase ? 'Basisuitrusting aanmaken' : 'Paklijst aanmaken'}</Button>}
      >
        {isBase
          ? 'Een klus krijgt nu alleen de paklijst van het pakket en de ingrediënten van de cocktails.'
          : 'Klussen met dit pakket krijgen nu alleen de basisuitrusting en de ingrediënten van de cocktails.'}
      </EmptyState>
    );
  }

  return (
    <Rows
      isBase={isBase}
      what={isBase ? 'basisuitrusting' : `paklijst van ${packageName}`}
      template={data.template}
      rows={data.rows}
      setRows={(next) => setData((current) => ({ ...current, rows: typeof next === 'function' ? next(current.rows) : next }))}
    />
  );
}

function Rows({ isBase, what, template, rows, setRows }: {
  isBase: boolean; what: string; template: PackingTemplate; rows: Row[]; setRows: SetData<Row[]>;
}) {
  // An example job, not stored anywhere.
  const [guests, setGuests] = useState<number | null>(80);
  const [cocktails, setCocktails] = useState<number | null>(200);

  const edit = useRows<Row>({
    key: keyOf(template), what, table: 'packing_template_items', rows, setRows,
  });

  /** The base kit has no choice of scale, so every change pins it to fixed
   *  whatever was stored. */
  function patch(id: string, values: Partial<Row>) {
    edit.patch(id, isBase && values.scale_factor !== null ? { ...values, scale_basis: 'fixed' } : values);
  }

  function amountOf(row: Row): { amount: string; basis: string } {
    if (row.scale_factor === null) return { amount: '', basis: '' };
    const rule = `${formatNumber(row.scale_factor)} ${row.unit}`;
    if (isBase) return { amount: rule, basis: '' };
    if (row.scale_basis === 'fixed') return { amount: rule, basis: 'vast aantal' };
    const people = row.scale_basis === 'per_guest' ? guests : cocktails;
    if (people === null) return { amount: rule, basis: PER[row.scale_basis].trim() };
    const { quantity } = scaleTemplateItem({ ...row, scale_factor: row.scale_factor }, people, people);
    return { amount: `${formatNumber(quantity)} ${row.unit}`, basis: `${rule}${PER[row.scale_basis]}` };
  }

  const addButton = (
    <Button
      icon={IconPlus}
      busy={edit.adding}
      onClick={() => void edit.add({
        template_id: template.id, name: '', category: 'barmateriaal', perishability: 'houdbaar',
        unit: 'st', scale_basis: 'fixed', scale_factor: 1,
      })}
    >
      Regel toevoegen
    </Button>
  );

  return (
    <div ref={edit.listRef} className="flex flex-col items-start gap-4">
      <p className="max-w-prose text-body text-prose">
        {isBase
          ? 'Dit gaat mee naar elke klus op locatie, naast de paklijst van het pakket. Staat iets op allebei, dan telt het hoogste aantal.'
          : 'De paklijst van elke klus met dit pakket begint met deze regels. De ingrediënten van de cocktails komen er vanzelf bij.'}
      </p>
      {rows.length === 0 ? (
        <div className="w-full">
          <EmptyState title="Nog geen regels" action={addButton}>
            {isBase ? 'Zet hier neer wat altijd in de bus ligt, zoals shakers en een snijplank.' : 'Denk aan glazen, ijs, rietjes en servetten.'}
          </EmptyState>
        </div>
      ) : (
        <>
          {!isBase && (
            <fieldset data-demo-free className="w-full max-w-sm">
              <legend className="mb-2 text-body font-medium text-ink">Rekenvoorbeeld</legend>
              <div className="grid grid-cols-2 gap-4">
                <NumberField label="Gasten" value={guests} onChange={setGuests} />
                <NumberField label="Cocktails" value={cocktails} onChange={setCocktails} />
              </div>
            </fieldset>
          )}
          <div className="w-full">
            <List label={isBase ? 'Basisuitrusting' : 'Regels van de paklijst'}>
              {rows.map((row) => {
                const fresh = edit.isFresh(row.id);
                return (
                  <EditableRow
                    key={row.id}
                    name={row.name}
                    unnamed="Regel zonder naam"
                    meta={kindOf(row)}
                    {...amountOf(row)}
                    problem={row.scale_factor === null ? 'Aantal ontbreekt' : undefined}
                    open={edit.isOpen(row.id)}
                    onToggle={(open) => edit.toggle(row.id, open)}
                    onRemove={() => void edit.remove(row)}
                    fresh={fresh}
                  >
                    <TextField
                      label="Naam" autoComplete="off" className="sm:col-span-2"
                      value={row.name} onChange={(name) => patch(row.id, { name })}
                    />
                    {!isBase && (
                      <SelectField
                        label="Berekening" className="sm:col-span-2" options={SCALES}
                        value={row.scale_basis} onChange={(scale_basis) => patch(row.id, { scale_basis })}
                      />
                    )}
                    <NumberField
                      label={`Aantal${isBase ? '' : PER[row.scale_basis]}${row.unit ? ` (${row.unit})` : ''}`}
                      decimals={3} autosaved showErrors={!fresh}
                      value={row.scale_factor} onChange={(scale_factor) => patch(row.id, { scale_factor })}
                    />
                    <TextField
                      label="Eenheid" autoComplete="off" placeholder="st"
                      value={row.unit} onChange={(unit) => patch(row.id, { unit })}
                    />
                    <SelectField label="Categorie" options={CATEGORIES} value={row.category} onChange={(category) => patch(row.id, { category })} />
                    <SelectField label="Houdbaarheid" options={PERISHABILITIES} value={row.perishability} onChange={(perishability) => patch(row.id, { perishability })} />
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
