import { useCallback, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { formatEuro } from '../../shared/lib/format';
import { AutosaveSheet } from '../components/AutosaveSheet';
import { FieldGroup, ItemSheet } from '../components/ItemSheet';
import { PackingTemplateEditor } from '../components/PackingTemplateEditor';
import { RemoveDialog } from '../components/RemoveDialog';
import { IconPlus, IconTrash } from '../components/icons';
import { AdminLayout } from '../layout/AdminLayout';
import { catchFocus, pageTitle } from '../lib/focus';
import { formatNumber } from '../lib/numbers';
import { SaveStatusProvider } from '../lib/saveState';
import { unwrap, useLoad } from '../lib/useLoad';
import { insertOnce, updateOnce } from '../lib/write';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Facts } from '../ui/Facts';
import { List, ListRow } from '../ui/List';
import { NumberField } from '../ui/NumberField';
import { SaveIndicator } from '../ui/SaveIndicator';
import { SelectField } from '../ui/SelectField';
import { SkeletonList } from '../ui/Skeleton';
import { Switch } from '../ui/Switch';
import { TextArea } from '../ui/TextArea';
import { TextField } from '../ui/TextField';
import { useToast } from '../ui/Toast';
import type { PriceUnit, ServicePackage } from '../../shared/types/db';

type Form = Omit<ServicePackage, 'id' | 'created_at' | 'price' | 'min_quantity'> & {
  price: number | null;
  min_quantity: number | null;
};

interface Item extends ServicePackage {
  /** Rows on its packing list. */
  packingRows: number;
}

const EMPTY: Form = {
  package_name: '', description: '', price: null, price_unit: 'per_cocktail', min_quantity: 1, category: '',
  is_featured: false, is_active: true,
};

const PRICE_UNITS: { value: PriceUnit; label: string }[] = [
  { value: 'per_cocktail', label: 'Per cocktail' },
  { value: 'per_person', label: 'Per persoon' },
];

/** The workshop form on the site looks for packages of this category. */
const WORKSHOP = 'workshop';

const formOf = (p: ServicePackage): Form => ({
  package_name: p.package_name, description: p.description, price: p.price, price_unit: p.price_unit,
  min_quantity: p.min_quantity, category: p.category, is_featured: p.is_featured, is_active: p.is_active,
});

async function load(): Promise<Item[]> {
  const rows = unwrap(await supabase
    .from('service_packages')
    .select('*, packing_templates(packing_template_items(id))')
    .order('created_at', { ascending: true })) ?? [];
  return rows.map(({ packing_templates, ...pkg }) => ({
    ...pkg,
    packingRows: packing_templates[0]?.packing_template_items.length ?? 0,
  }));
}

export function ServicePackages() {
  return (
    <SaveStatusProvider>
      <PackagesScreen />
      <SaveIndicator />
    </SaveStatusProvider>
  );
}

function PackagesScreen() {
  const toast = useToast();
  const { data: packages, setData: setPackages, error, loading, reload } = useLoad(load, []);

  /** Null is a new package; undefined is no form. */
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const [form, setForm] = useState<Form>(EMPTY);
  const [baseline, setBaseline] = useState<Form>(EMPTY);
  /** Stays the same while the form is open, so saving twice still adds one. */
  const [newId, setNewId] = useState('');
  const [tried, setTried] = useState(false);
  const opener = useRef<HTMLElement>(null);
  const [removing, setRemoving] = useState(false);
  const [packing, setPacking] = useState<Item | null>(null);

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
    if (!form.package_name.trim() || !form.description.trim() || !form.category.trim()
      || form.price === null || form.min_quantity === null) return 'invalid';

    let saved: ServicePackage;
    try {
      if (!editing) saved = await insertOnce<ServicePackage>('service_packages', { ...form, id: newId });
      else if (await updateOnce('service_packages', editing.id, form) === 'stored') saved = { ...editing, ...form } as ServicePackage;
      else throw new Error('Not stored');
    } catch (cause) {
      console.error('Failed to save package', cause);
      // The list behind the form shows what is stored.
      void reload();
      return 'failed';
    }
    setPackages((all) => (editing
      ? all.map((p) => (p.id === saved.id ? { ...p, ...saved } : p))
      : [...all, { ...saved, packingRows: 0 }]));
    setEditing(undefined);
    toast.success(editing ? `${saved.package_name} opgeslagen` : `${saved.package_name} toegevoegd`);
    return 'saved';
  }

  function removed(outcome: 'deleted' | 'archived') {
    if (!editing) return;
    setPackages((all) => (outcome === 'deleted'
      ? all.filter((p) => p.id !== editing.id)
      : all.map((p) => (p.id === editing.id ? { ...p, is_active: false } : p))));
    setRemoving(false);
    setEditing(undefined);
    toast.success(outcome === 'deleted' ? `${editing.package_name} verwijderd` : `${editing.package_name} staat op inactief`);
    // Both dialogs close at once, and the row may be gone.
    catchFocus(() => (opener.current?.isConnected ? opener.current : pageTitle()));
  }

  const packingId = packing?.id;
  const countPacking = useCallback((packingRows: number) => {
    setPackages((all) => all.map((p) => (p.id === packingId ? { ...p, packingRows } : p)));
  }, [packingId, setPackages]);
  const closePacking = useCallback(() => setPacking(null), []);

  const isWorkshop = Boolean(editing) && baseline.category === WORKSHOP;

  return (
    <AdminLayout
      title="Pakketten"
      actions={<Button variant="primary" icon={IconPlus} onClick={() => openForm(null)} disabled={!packages}>Nieuw pakket</Button>}
    >
      <div className="flex max-w-4xl flex-col gap-4">
        <p className="max-w-prose text-body text-prose">
          Kies een pakket om de prijs of tekst te wijzigen. Onder Paklijst staat wat er standaard meegaat.
        </p>
        {error && !packages ? (
          <ErrorState title="Pakketten laden lukt niet" onRetry={() => void reload()} busy={loading} />
        ) : !packages ? <SkeletonList rows={4} /> : packages.length === 0 ? (
          <EmptyState title="Nog geen pakketten" action={<Button icon={IconPlus} onClick={() => openForm(null)}>Nieuw pakket</Button>}>
            Klanten kiezen een pakket als ze een offerte aanvragen.
          </EmptyState>
        ) : (
          <List label="Pakketten">
            {packages.map((pkg) => (
              <ListRow
                key={pkg.id}
                title={pkg.package_name}
                onClick={() => openForm(pkg)}
                meta={<PackageFacts pkg={pkg} />}
                trailing={(pkg.is_featured || !pkg.is_active) && (
                  <span className="flex flex-wrap gap-2">
                    {!pkg.is_active && <Badge>Inactief</Badge>}
                    {pkg.is_featured && <Badge tone="gold">Uitgelicht</Badge>}
                  </span>
                )}
                actions={<Button onClick={() => setPacking(pkg)} aria-label={`Paklijst van ${pkg.package_name}`}>Paklijst</Button>}
              />
            ))}
          </List>
        )}
      </div>

      <ItemSheet
        open={editing !== undefined}
        title={editing ? editing.package_name : 'Nieuw pakket'}
        what="dit pakket"
        dirty={JSON.stringify(form) !== JSON.stringify(baseline)}
        onSave={save}
        onClose={() => setEditing(undefined)}
      >
        <FieldGroup title="Gegevens">
          <TextField
            label="Naam" required autoComplete="off" value={form.package_name} onChange={(package_name) => set({ package_name })}
            error={missing(form.package_name, 'Geef het pakket een naam.')}
            hint={isWorkshop && 'Het workshopformulier op de site zoekt precies deze naam. Verander je hem, dan komt een aanvraag alleen nog per mail binnen.'}
          />
          <TextArea
            label="Omschrijving" required rows={4} value={form.description} onChange={(description) => set({ description })}
            error={missing(form.description, 'Vertel kort wat de klant krijgt.')}
          />
          <TextField
            label="Categorie" required autoComplete="off" autoCapitalize="none" value={form.category} onChange={(category) => set({ category })}
            error={missing(form.category, 'Vul een categorie in, bijvoorbeeld bartending.')}
            hint={isWorkshop && 'Laat dit op workshop staan, anders vindt het workshopformulier het pakket niet.'}
          />
        </FieldGroup>
        <FieldGroup title="Prijs">
          <SelectField label="Prijseenheid" options={PRICE_UNITS} value={form.price_unit} onChange={(price_unit) => set({ price_unit })} />
          <NumberField
            label={form.price_unit === 'per_cocktail' ? 'Prijs per cocktail (€)' : 'Prijs per persoon (€)'} decimals={2} money showErrors={tried}
            value={form.price} onChange={(price) => set({ price })}
            hint={form.price_unit === 'per_cocktail' && 'Komt op de site en in een nieuwe offerte. Het bedrag achter Geschat bij een aanvraag rekent met de prijs in Instellingen; dat ziet de klant niet.'}
          />
          <NumberField
            label={form.price_unit === 'per_cocktail' ? 'Minimale afname (cocktails)' : 'Minimale afname (personen)'} min={1} showErrors={tried}
            value={form.min_quantity} onChange={(min_quantity) => set({ min_quantity })}
          />
        </FieldGroup>
        <FieldGroup title="Zichtbaarheid">
          <Switch
            label="Actief" description="Zet dit uit om het pakket van de site te halen."
            checked={form.is_active} onChange={(is_active) => set({ is_active })}
          />
          <Switch
            label="Uitgelicht" description="Klanten kunnen het kiezen in de offerteaanvraag op de site."
            checked={form.is_featured} onChange={(is_featured) => set({ is_featured })}
          />
        </FieldGroup>
        {editing && (
          <Button variant="danger" icon={IconTrash} className="self-start" onClick={() => setRemoving(true)}>Pakket verwijderen</Button>
        )}
      </ItemSheet>

      <RemoveDialog
        table="service_packages"
        target={removing && editing ? { id: editing.id, name: editing.package_name, is_active: editing.is_active } : null}
        onCancel={() => setRemoving(false)}
        onDone={removed}
      />

      <AutosaveSheet open={packing !== null} title={`Paklijst ${packing?.package_name ?? ''}`} onClose={closePacking}>
        {packing && <PackingTemplateEditor packageId={packing.id} packageName={packing.package_name} onCount={countPacking} />}
      </AutosaveSheet>
    </AdminLayout>
  );
}

function PackageFacts({ pkg }: { pkg: Item }) {
  const perCocktail = pkg.price_unit === 'per_cocktail';
  return (
    <>
      <Facts items={[
        `${formatEuro(pkg.price)} ${perCocktail ? 'per cocktail' : 'per persoon'}`,
        `vanaf ${formatNumber(pkg.min_quantity)} ${perCocktail ? 'cocktails' : 'personen'}`,
      ]} />
      <span className="block">
        {pkg.packingRows ? `Paklijst met ${pkg.packingRows} ${pkg.packingRows === 1 ? 'regel' : 'regels'}` : 'Nog geen paklijst'}
      </span>
    </>
  );
}
