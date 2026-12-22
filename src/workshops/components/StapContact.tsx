import { FormField } from '../../shared/components/FormField';
import { formatDateLongNL } from '../../shared/lib/format';
import { normaliseerTijd, type ReserveringForm, type StapProps } from '../lib/reservering';

export function StapContact({ form, fouten, onWijzig }: StapProps) {
  return (
    <>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <FormField label="Naam" error={fouten.naam}>
          {(control) => (
            <input
              {...control}
              type="text"
              autoComplete="name"
              value={form.naam}
              onChange={(e) => onWijzig({ naam: e.target.value })}
            />
          )}
        </FormField>
        <FormField label="E-mailadres" error={fouten.email}>
          {(control) => (
            <input
              {...control}
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => onWijzig({ email: e.target.value })}
            />
          )}
        </FormField>
        <FormField label="Telefoonnummer" error={fouten.telefoon}>
          {(control) => (
            <input
              {...control}
              type="tel"
              autoComplete="tel"
              value={form.telefoon}
              onChange={(e) => onWijzig({ telefoon: e.target.value })}
            />
          )}
        </FormField>
      </div>

      <Samenvatting form={form} />

      {/* AVG art. 13: say what happens to the data where it is handed over,
          not only in a link at the bottom of the page. */}
      <p className="mt-4 text-sm leading-[1.6] text-prose md:text-base">
        We gebruiken je gegevens alleen om deze reservering te regelen. Wat we bewaren en hoe lang, staat in de{' '}
        <a href="/privacy/" className="text-link">privacyverklaring</a>.
      </p>
    </>
  );
}

/** Reminds the guest what they picked on step 1, so "Terug" is a choice rather
 *  than the only way to check. */
function Samenvatting({ form }: { form: ReserveringForm }) {
  const delen = [
    form.waar === 'bar' ? 'In de bar' : `Op locatie in ${form.plaats.trim()}`,
    `${form.personen} personen`,
    form.arrangement,
    formatDateLongNL(form.datum),
    `vanaf ${normaliseerTijd(form.tijd) ?? form.tijd.trim()}`,
  ].filter(Boolean);

  return (
    <p className="mt-5 rounded-field border border-line px-4 py-3 text-sm leading-[1.6] text-prose md:mt-6 md:px-5 md:text-base">
      {delen.join(' · ')}
    </p>
  );
}
