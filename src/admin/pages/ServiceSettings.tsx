import { useState, type ReactNode } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { AdminLayout } from '../layout/AdminLayout';
import { emailProblem } from '../lib/email';
import type { NumberRule } from '../lib/numbers';
import { SaveStatusProvider, useRowSaver } from '../lib/saveState';
import { unwrap, useLoad } from '../lib/useLoad';
import { ErrorState } from '../ui/ErrorState';
import { NumberField } from '../ui/NumberField';
import { SaveIndicator } from '../ui/SaveIndicator';
import { Skeleton } from '../ui/Skeleton';
import { TextField } from '../ui/TextField';
import type { ServiceSettings as Settings } from '../../shared/types/db';

/** Everything the form may write, so nothing else travels back to the database. */
const TEXTS = [
  'business_name', 'business_email', 'business_phone', 'business_address', 'kvk_number', 'vat_number', 'iban',
] as const satisfies readonly (keyof Settings)[];
const NUMBERS = [
  'vat_rate', 'quote_valid_days', 'cocktail_price', 'min_cocktails', 'workshop_price_per_person',
  'travel_fee_near', 'travel_fee_far', 'travel_near_km_limit',
  'booking_notice_hours', 'max_guests', 'nudge_new_days', 'nudge_quote_days',
] as const satisfies readonly (keyof Settings)[];

type TextKey = (typeof TEXTS)[number];
type NumberKey = (typeof NUMBERS)[number];
type Values = Record<TextKey, string> & Record<NumberKey, number>;
/** Null while what is typed is not a usable number. */
type Form = Record<TextKey, string> & Record<NumberKey, number | null>;

function valuesOf(s: Settings): Values {
  return Object.fromEntries([...TEXTS.map((k) => [k, s[k] ?? '']), ...NUMBERS.map((k) => [k, s[k]])]) as Values;
}

export function ServiceSettings() {
  const { data, error, loading, reload } = useLoad<Settings>(async () =>
    unwrap(await supabase.from('service_settings').select('*').limit(1).single())!, []);

  return (
    <SaveStatusProvider>
      <AdminLayout title="Instellingen">
        {error && !data ? (
          <ErrorState title="Instellingen laden lukt niet" onRetry={() => void reload()} busy={loading} />
        ) : !data ? <SettingsSkeleton /> : <SettingsForm settings={data} />}
      </AdminLayout>
      <SaveIndicator />
    </SaveStatusProvider>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const saver = useRowSaver<Values>({
    key: 'instellingen',
    what: 'instellingen',
    save: async (id, edit) => {
      const { error } = await supabase.from('service_settings').update(edit).eq('id', id);
      if (!error) return null;
      console.error('Failed to save settings', error);
      return 'Opslaan lukt niet. Je wijzigingen staan er nog.';
    },
  });
  const [form, setForm] = useState<Form>(() => ({ ...valuesOf(settings), ...saver.edits(settings.id) }));

  /** A field that does not hold something usable keeps its stored value. */
  function set<K extends TextKey | NumberKey>(key: K, value: Form[K], usable = value !== null) {
    setForm((f) => ({ ...f, [key]: value }));
    saver.touch(settings.id, { [key]: usable ? value : undefined } as Partial<Values>);
  }
  const text = (key: TextKey) => ({ value: form[key], onChange: (v: string) => set(key, v) });
  const number = (key: NumberKey, rule: NumberRule & { money?: boolean } = {}) => ({
    ...rule, autosaved: true, value: form[key], onChange: (v: number | null) => set(key, v),
  });
  const euros = { decimals: 2, money: true };

  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <Group title="Bedrijf" text="Staat bovenaan elke offerte. Lege regels laat de offerte weg.">
        <TextField label="Bedrijfsnaam" autoComplete="organization" {...text('business_name')} />
        <EmailField value={form.business_email} onChange={(v) => set('business_email', v.trim(), !emailProblem(v))} />
        <TextField label="Telefoonnummer" type="tel" autoComplete="tel" {...text('business_phone')} />
        <TextField label="Adres" autoComplete="street-address" {...text('business_address')} />
        <TextField label="KVK-nummer" inputMode="numeric" autoComplete="off" {...text('kvk_number')} />
        <TextField label="Btw-nummer" hint="Bijvoorbeeld NL123456789B01" autoComplete="off" autoCapitalize="characters" {...text('vat_number')} />
        <TextField label="IBAN" autoComplete="off" autoCapitalize="characters" {...text('iban')} />
      </Group>

      <Group title="Prijzen en offerte" text="Met deze prijzen rekent de site het bedrag uit dat bij een aanvraag achter Geschat staat. De klant ziet dat bedrag niet. Een nieuwe offerte neemt de prijs van het pakket.">
        <NumberField label="Prijs per cocktail (€)" {...number('cocktail_price', euros)} />
        <NumberField label="Workshopprijs per persoon (€)" {...number('workshop_price_per_person', euros)} />
        <NumberField label="Btw-tarief (%)" hint="Voor de regels van een nieuwe offerte." {...number('vat_rate', { decimals: 2, max: 100 })} />
        <NumberField label="Offerte geldig (dagen)" hint="Vult Geldig tot in een nieuwe offerte in." {...number('quote_valid_days', { min: 1 })} />
      </Group>

      <Group title="Voorrijkosten">
        <NumberField label="Dichtbij (€)" {...number('travel_fee_near', euros)} />
        <NumberField label="Verder weg (€)" {...number('travel_fee_far', euros)} />
        <NumberField label="Dichtbij is tot en met (km)" {...number('travel_near_km_limit', { decimals: 1 })} />
      </Group>

      <Group title="Grenzen">
        <NumberField label="Minimum aantal cocktails" hint="Vraagt een pakket meer, dan geldt het pakket." {...number('min_cocktails')} />
        <NumberField label="Aanvragen kan tot (uur vooraf)" hint="Voor een workshop geldt op de site altijd minstens 72 uur." {...number('booking_notice_hours')} />
        <NumberField label="Maximaal aantal gasten" hint="Een grotere groep kan via de site geen offerte aanvragen." {...number('max_guests')} />
      </Group>

      <Group title="Opvolging" text="Bepaalt wanneer een klant bij Eerst dit op Vandaag komt te staan.">
        <NumberField label="Aanvraag zonder antwoord na (dagen)" hint="Telt vanaf de dag dat de aanvraag binnenkwam." {...number('nudge_new_days')} />
        <NumberField label="Offerte zonder reactie na (dagen)" hint="Telt vanaf het versturen, zolang de datum van de klus nog komt." {...number('nudge_quote_days')} />
      </Group>
    </div>
  );
}

/** Goes on every quote, so an address that cannot be right is not stored. */
function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [left, setLeft] = useState(false);
  const problem = left ? emailProblem(text) : null;
  return (
    <TextField
      label="E-mailadres" type="email" autoComplete="email"
      value={text}
      onChange={(next) => { setText(next); onChange(next); }}
      onBlur={() => setLeft(true)}
      error={problem && `${problem} Dit veld is nog niet opgeslagen.`}
    />
  );
}

function Group({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-title">{title}</legend>
      {text && <p className="mt-1 max-w-prose text-body text-prose">{text}</p>}
      <div className="mt-4 grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function SettingsSkeleton() {
  return (
    <div role="status" className="flex max-w-2xl flex-col gap-10">
      <span className="sr-only">Laden</span>
      {[7, 3, 3].map((fields, i) => (
        <div key={i}>
          <Skeleton className="h-5 w-32" />
          <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
            {Array.from({ length: fields }, (_, f) => (
              <div key={f} className="flex flex-col gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-11 w-full" /></div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
