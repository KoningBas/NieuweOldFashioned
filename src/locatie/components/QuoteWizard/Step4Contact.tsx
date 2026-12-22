import { FormField } from '../../../shared/components/FormField';
import type { StepProps } from './wizard';

export function Step4Contact({ state, errors, onChange }: StepProps) {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <FormField label="Naam" error={errors.fullName}>
          {(control) => (
            <input
              {...control}
              type="text"
              autoComplete="name"
              value={state.fullName}
              onChange={(e) => onChange({ fullName: e.target.value })}
            />
          )}
        </FormField>
        <FormField label="E-mailadres" error={errors.email}>
          {(control) => (
            <input
              {...control}
              type="email"
              autoComplete="email"
              value={state.email}
              onChange={(e) => onChange({ email: e.target.value })}
            />
          )}
        </FormField>
      </div>

      <FormField label="Telefoonnummer" error={errors.phone}>
        {(control) => (
          <input
            {...control}
            type="tel"
            autoComplete="tel"
            value={state.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
          />
        )}
      </FormField>

      <FormField label="Bijzonderheden" optional>
        {(control) => (
          <textarea
            {...control}
            rows={2}
            value={state.specialRequests}
            onChange={(e) => onChange({ specialRequests: e.target.value })}
            className={`${control.className} md:min-h-[8rem]`}
          />
        )}
      </FormField>

      {/* AVG art. 13: say what happens to the data where it is handed over,
          not only in a link at the bottom of the page. */}
      <p className="text-sm leading-[1.6] text-prose md:text-base">
        We gebruiken je gegevens alleen om deze aanvraag te beantwoorden en de boeking te regelen.
        Wat we bewaren en hoe lang, staat in de{' '}
        <a href="/privacy/" className="text-link">privacyverklaring</a>.
      </p>
    </div>
  );
}
