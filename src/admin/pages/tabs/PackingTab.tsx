// The packing list, used standing at the van with one hand: big rows, progress
// always in view. Changing a line happens in a sheet.

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../../shared/lib/supabase';
import { generatePackingList, PackingError, type Left } from '../../lib/generatePacking';
import { formatNumber } from '../../lib/numbers';
import { usePageSaveState } from '../../lib/saveState';
import { createTickQueue } from '../../lib/tickQueue';
import { unwrap, useLoad } from '../../lib/useLoad';
import { insertOnce, removeOnce, updateOnce } from '../../lib/write';
import { ItemSheet } from '../../components/ItemSheet';
import { IconAlert, IconMore, IconPackage, IconPlus, IconTrash } from '../../components/icons';
import { Button } from '../../ui/Button';
import { CheckRow } from '../../ui/CheckRow';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { IconButton } from '../../ui/IconButton';
import { List } from '../../ui/List';
import { NumberField } from '../../ui/NumberField';
import { ProgressBar } from '../../ui/ProgressBar';
import { Segmented } from '../../ui/Segmented';
import { SelectField } from '../../ui/SelectField';
import { SkeletonList } from '../../ui/Skeleton';
import { StickyBar } from '../../ui/StickyBar';
import { TextField } from '../../ui/TextField';
import { useToast } from '../../ui/Toast';
import {
  CATEGORY_LABELS, CATEGORY_ORDER, PERISHABILITY_LABELS, PERISHABILITY_ORDER,
} from '../../../shared/lib/packing';
import type { PackingCategory, PackingList, PackingListItem, Perishability, QuoteRequest } from '../../../shared/types/db';

interface Props {
  request: QuoteRequest;
  onLogged: () => void;
  onOpenCocktails: () => void;
}

interface Loaded {
  list: PackingList | null;
  items: PackingListItem[];
  chosen: { name: string; count: number }[];
}

/** By what is stored when it goes wrong halfway. */
const REMAKE_FAILED: Record<Left, string> = {
  old: 'Paklijst opnieuw maken lukt niet. Je oude lijst staat er nog.',
  both: 'Paklijst opnieuw maken is halverwege gestopt. De oude en de nieuwe regels staan nu door elkaar. Maak de lijst nog een keer opnieuw.',
  unknown: 'De app krijgt geen antwoord en weet niet of je paklijst is gewijzigd. Maak hem opnieuw zodra je verbinding hebt.',
};

type Order = 'categorie' | 'houdbaarheid';
const ORDERS = [
  { value: 'categorie', label: 'Categorie' },
  { value: 'houdbaarheid', label: 'Houdbaarheid' },
] as const;

interface Form {
  name: string;
  quantity: number | null;
  unit: string;
  category: PackingCategory;
  perishability: Perishability;
}

const NEW_ITEM: Form = { name: '', quantity: 1, unit: 'st', category: 'barmateriaal', perishability: 'houdbaar' };
const toForm = ({ name, quantity, unit, category, perishability }: PackingListItem): Form =>
  ({ name, quantity, unit, category, perishability });

const CATEGORIES = CATEGORY_ORDER.map((value) => ({ value, label: CATEGORY_LABELS[value] }));
const PERISHABILITIES = PERISHABILITY_ORDER.map((value) => ({ value, label: PERISHABILITY_LABELS[value] }));

const bySort = (a: PackingListItem, b: PackingListItem) => a.sort_order - b.sort_order;

export function PackingTab({ request, onLogged, onOpenCocktails }: Props) {
  const toast = useToast();
  const page = usePageSaveState();
  const [order, setOrder] = useState<Order>('categorie');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const actions = useRef<HTMLDivElement>(null);

  const { data, error, loading, reload, setData } = useLoad<Loaded>(async () => {
    const [listRes, chosenRes] = await Promise.all([
      supabase.from('packing_lists').select('*').eq('request_id', request.id).maybeSingle(),
      supabase.from('request_cocktails').select('planned_count, cocktail_menu(name)').eq('request_id', request.id),
    ]);
    const list: PackingList | null = unwrap(listRes);
    const items: PackingListItem[] = list
      ? unwrap(await supabase.from('packing_list_items').select('*').eq('list_id', list.id).order('sort_order')) ?? []
      : [];
    const chosen = (unwrap(chosenRes) ?? [])
      // Typed as an array, but there is one cocktail per row.
      .map((row) => ({ name: [row.cocktail_menu].flat()[0]?.name ?? 'Onbekende cocktail', count: row.planned_count as number }))
      .sort((a, b) => b.count - a.count);
    return { list, items, chosen };
  }, [request.id]);

  // Changed on the cocktails tab while this one stayed open.
  const seen = useRef(request.cocktails_updated_at);
  useEffect(() => {
    if (seen.current === request.cocktails_updated_at) return;
    seen.current = request.cocktails_updated_at;
    void reload();
  }, [request.cocktails_updated_at, reload]);

  const setItems = (change: (items: PackingListItem[]) => PackingListItem[]) =>
    setData((d) => ({ ...d, items: change(d.items) }));
  const patchItem = (id: string, patch: Partial<PackingListItem>) =>
    setItems((items) => items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const onTickFailed = useRef<(id: string, stored: boolean) => void>(() => {});
  onTickFailed.current = (id, stored) => {
    patchItem(id, { is_checked: stored });
    const name = data?.items.find((i) => i.id === id)?.name || 'Regel';
    toast.error(`${name} ${stored ? 'terugzetten' : 'afvinken'} lukt niet. Probeer het opnieuw.`);
  };
  const tick = useMemo(() => createTickQueue(
    async (id, checked) => await updateOnce('packing_list_items', id, { is_checked: checked }) === 'stored',
    (id, stored) => onTickFailed.current(id, stored),
  ), []);

  function toggle(item: PackingListItem, checked: boolean) {
    patchItem(item.id, { is_checked: checked });
    void tick(item.id, checked, item.is_checked);
  }

  // The sheet keeps its last item while it slides away.
  const [sheet, setSheet] = useState<{ open: boolean; item: PackingListItem | null }>({ open: false, item: null });
  const [form, setForm] = useState<Form>(NEW_ITEM);
  const [checkedForm, setCheckedForm] = useState(false);
  const patchForm = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  function openSheet(item: PackingListItem | null) {
    setForm(item ? toForm(item) : NEW_ITEM);
    setCheckedForm(false);
    newId.current = crypto.randomUUID();
    setSheet({ open: true, item });
  }
  /** Stays the same while the sheet is open, so saving twice still adds one. */
  const newId = useRef('');
  const closeSheet = () => setSheet((s) => ({ ...s, open: false }));

  async function saveSheet(): Promise<'saved' | 'failed' | 'invalid'> {
    const name = form.name.trim();
    if (!name || form.quantity === null) { setCheckedForm(true); return 'invalid'; }
    const values = { ...form, name, quantity: form.quantity, unit: form.unit.trim() };
    try {
      if (sheet.item) {
        if (await updateOnce('packing_list_items', sheet.item.id, values) !== 'stored') return 'failed';
        patchItem(sheet.item.id, values);
      } else {
        const added = await insertOnce<PackingListItem>('packing_list_items', {
          ...values, id: newId.current, list_id: data!.list!.id, origin: 'manual',
          sort_order: Math.max(-1, ...data!.items.map((i) => i.sort_order)) + 1,
        });
        setItems((items) => [...items, added]);
      }
    } catch (cause) {
      console.error('Failed to save packing item', cause);
      return 'failed';
    }
    closeSheet();
    toast.success(sheet.item ? `${name} opgeslagen` : `${name} toegevoegd`);
    return 'saved';
  }

  async function remove(item: PackingListItem) {
    const name = item.name || 'Regel';
    closeSheet();
    if (!(await removeOnce('packing_list_items', item.id)).gone) {
      toast.error(`${name} verwijderen lukt niet. De regel staat er nog.`);
      return;
    }
    // The button this came from goes with the row.
    actions.current?.querySelector('button')?.focus({ preventScroll: true });
    setItems((items) => items.filter((i) => i.id !== item.id));
    toast.undo(`${name} verwijderd`, async () => {
      try {
        await insertOnce('packing_list_items', { ...item });
      } catch (cause) {
        console.error('Failed to restore packing item', cause);
        toast.error(`${name} terugzetten lukt niet. Voeg de regel opnieuw toe.`);
        return;
      }
      setItems((items) => [...items, item].sort(bySort));
    });
  }

  async function generate() {
    if (busy || !data) return;
    setBusy(true);
    try {
      // The amounts you just typed on the cocktails tab have to count.
      if (!await page.saveNow()) {
        toast.error('Niet alle wijzigingen zijn opgeslagen. Probeer dat eerst opnieuw.');
        return;
      }
      const { list, items, stamped } = await generatePackingList(request, data.list);
      setData((d) => ({ ...d, list, items }));
      if (stamped) toast.success(`Paklijst klaar, ${items.length} regels`);
      else toast.error('De nieuwe paklijst staat er. Alleen het tijdstip is niet bewaard, dus een melding over gewijzigde cocktails kan blijven staan.');
      onLogged();
    } catch (cause) {
      console.error('Failed to generate packing list', cause);
      toast.error(data.list && cause instanceof PackingError
        ? REMAKE_FAILED[cause.left]
        : 'Paklijst maken lukt niet. Probeer het opnieuw.');
      void reload();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  if (!data) {
    return error
      ? <ErrorState title="Paklijst laden lukt niet" onRetry={() => void reload()} busy={loading} />
      : <SkeletonList rows={6} />;
  }

  const { list, items, chosen } = data;
  const planned = chosen.reduce((sum, c) => sum + c.count, 0);
  const chosenLine = chosen.map((c) => `${c.count} × ${c.name}`).join(', ');

  if (!list) {
    return (
      <EmptyState
        title="Nog geen paklijst"
        icon={IconPackage}
        action={(
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" busy={busy} onClick={() => void generate()}>Paklijst maken</Button>
            <Button onClick={onOpenCocktails}>{chosen.length > 0 ? 'Cocktails aanpassen' : 'Cocktails kiezen'}</Button>
          </div>
        )}
      >
        <p>De lijst komt uit je basisuitrusting, het pakket en de gekozen cocktails. Daarna pas je regels aan en vink je af.</p>
        <p className="mt-3 text-ink">
          {chosen.length > 0
            ? <>{chosenLine}. <span className="text-prose">{planned} van {request.cocktail_count} cocktails verdeeld.</span></>
            : 'Er zijn nog geen cocktails gekozen. Dan staan er geen ingrediënten op de lijst.'}
        </p>
      </EmptyState>
    );
  }

  const checked = items.filter((i) => i.is_checked).length;
  const stale = Boolean(
    list.generated_at && request.cocktails_updated_at
    && new Date(request.cocktails_updated_at) > new Date(list.generated_at),
  );

  // Your own lines stay together, so a new one lands where you look for it.
  const generated = items.filter((i) => i.origin !== 'manual');
  const groups = [
    ...(order === 'categorie'
      ? CATEGORY_ORDER.map((c) => ({ title: CATEGORY_LABELS[c], rows: generated.filter((i) => i.category === c) }))
      : PERISHABILITY_ORDER.map((p) => ({ title: PERISHABILITY_LABELS[p], rows: generated.filter((i) => i.perishability === p) }))),
    { title: 'Eigen regels', rows: items.filter((i) => i.origin === 'manual') },
  ].filter((g) => g.rows.length > 0);

  const original = sheet.item ? toForm(sheet.item) : NEW_ITEM;

  return (
    <div>
      {stale && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border border-line bg-surface-elevated px-4 py-3">
          <p className="flex min-w-52 flex-1 items-start gap-2 text-body text-ink">
            <IconAlert size={20} className="mt-0.5 shrink-0 text-danger" />
            De cocktails zijn gewijzigd nadat deze lijst is gemaakt.
          </p>
          <Button onClick={() => setAsking(true)}>Bijwerken</Button>
        </div>
      )}

      <StickyBar className="-mt-3 mb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <ProgressBar label="Ingepakt" value={checked} max={items.length} className="min-w-52 flex-1" />
          <Segmented label="Sorteren op" value={order} onChange={setOrder} options={ORDERS} className="max-sm:w-full" />
        </div>
      </StickyBar>

      {items.length === 0 ? (
        <EmptyState title="Deze paklijst is leeg" icon={IconPackage}>
          Voeg zelf regels toe, of maak de lijst opnieuw.
        </EmptyState>
      ) : (
        <div className="lg:columns-2 lg:gap-8">
          {groups.map((group) => (
            <section key={group.title} aria-label={group.title} className="break-inside-avoid pb-6">
              <h2 className="mb-2 flex items-baseline justify-between gap-4 text-body font-medium text-ink">
                {group.title}
                <span className="text-small font-normal text-muted">
                  {group.rows.filter((r) => r.is_checked).length} van {group.rows.length}
                </span>
              </h2>
              <List>
                {group.rows.map((item) => (
                  <CheckRow
                    key={item.id}
                    label={item.name || 'Zonder naam'}
                    amount={`${formatNumber(item.quantity)} ${item.unit}`}
                    checked={item.is_checked}
                    onChange={(next) => toggle(item, next)}
                    actions={<IconButton label={`${item.name || 'Regel zonder naam'} aanpassen`} icon={IconMore} onClick={() => openSheet(item)} />}
                  />
                ))}
              </List>
            </section>
          ))}
        </div>
      )}

      <div ref={actions} className="mt-2 flex flex-wrap gap-3">
        <Button icon={IconPlus} onClick={() => openSheet(null)}>Regel toevoegen</Button>
        <Button variant="quiet" className="max-sm:-ml-4" onClick={() => setAsking(true)}>Opnieuw maken</Button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line pt-4">
        <p className="min-w-0 text-body text-prose">{chosenLine || 'Geen cocktails gekozen'}</p>
        <Button variant="quiet" className="-ml-4 sm:ml-0" onClick={onOpenCocktails}>Cocktails aanpassen</Button>
      </div>

      <ConfirmDialog
        open={asking}
        title="Paklijst opnieuw maken?"
        confirmLabel="Opnieuw maken"
        cancelLabel="Niet doen"
        tone="danger"
        busy={busy}
        onConfirm={() => void generate()}
        onCancel={() => setAsking(false)}
      >
        Je vinkjes, aanpassingen en eigen regels gaan verloren.
      </ConfirmDialog>

      <ItemSheet
        open={sheet.open}
        title={sheet.item ? 'Regel aanpassen' : 'Regel toevoegen'}
        what="deze regel"
        dirty={sheet.open && JSON.stringify(form) !== JSON.stringify(original)}
        onSave={saveSheet}
        onClose={closeSheet}
      >
        <div className="flex flex-col gap-4">
          <TextField
            label="Naam"
            value={form.name}
            onChange={(name) => patchForm({ name })}
            error={checkedForm && !form.name.trim() ? 'Vul in wat er mee moet.' : null}
          />
          <div className="grid grid-cols-2 items-start gap-4">
            <NumberField label="Aantal" decimals={2} value={form.quantity} onChange={(quantity) => patchForm({ quantity })} showErrors={checkedForm} />
            <TextField label="Eenheid" value={form.unit} onChange={(unit) => patchForm({ unit })} />
          </div>
          <SelectField label="Categorie" value={form.category} options={CATEGORIES} onChange={(category) => patchForm({ category })} />
          <SelectField label="Houdbaarheid" value={form.perishability} options={PERISHABILITIES} onChange={(perishability) => patchForm({ perishability })} />
          {sheet.item && (
            <Button variant="quiet" icon={IconTrash} className="-ml-4 self-start" onClick={() => void remove(sheet.item!)}>Regel verwijderen</Button>
          )}
        </div>
      </ItemSheet>
    </div>
  );
}
