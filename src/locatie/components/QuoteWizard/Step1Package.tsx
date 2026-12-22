import { useId, useRef } from 'react';
import type { ServicePackage } from '../../../shared/types/db';
import type { Resource } from '../../../shared/lib/useResource';
import { ContactText } from '../../../shared/components/ContactText';
import { FieldError, FormField } from '../../../shared/components/FormField';
import { LoadError } from '../../../shared/components/LoadError';
import { EMAIL, TELEFOON } from '../../../shared/lib/contact';
import { formatEuro } from '../../../shared/lib/format';
import type { StepProps } from './wizard';

interface Props extends StepProps {
  packages: Resource<ServicePackage[]>;
  onRetry: () => void;
}

export function Step1Package({ state, errors, onChange, packages, onRetry }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const errorId = useId();
  const offered = packages.status === 'ready' ? packages.data : [];
  // Without cards the group itself already says what is wrong.
  const error = packages.status === 'loading' || offered.length > 0 ? errors.packageId : undefined;

  return (
    <>
      <div
        ref={list}
        tabIndex={-1}
        role="group"
        aria-label="Pakketten"
        aria-describedby={error ? errorId : undefined}
        data-invalid={errors.packageId ? '' : undefined}
        className="mb-5 outline-none md:mb-12"
      >
        {/* Above the cards: below them it can fall outside a phone's screen. */}
        {error && (
          <div className="mb-3 md:mb-5">
            <FieldError id={errorId}>{error}</FieldError>
          </div>
        )}
        {packages.status === 'loading' && (
          // As tall as the two cards that take its place.
          <p role="status" className="grid min-h-[29rem] place-items-center rounded-card border border-line text-base text-prose lg:min-h-[17rem]">
            De pakketten laden…
          </p>
        )}
        {packages.status === 'error' && (
          <LoadError
            message={`De pakketten laden niet. Probeer het opnieuw, mail ${EMAIL} of bel ${TELEFOON}.`}
            onRetry={() => {
              // The button goes away, so the focus moves to where the packages appear.
              list.current?.focus();
              onRetry();
            }}
          />
        )}
        {packages.status === 'ready' && offered.length === 0 && (
          <p role="status" className="rounded-card border border-line p-4 text-base leading-[1.6] text-prose md:p-6">
            <ContactText>
              {`Er staan op dit moment geen pakketten online. Mail ${EMAIL} of bel ${TELEFOON}, dan maken we een offerte voor je.`}
            </ContactText>
          </p>
        )}
        {offered.length > 0 && (
          <div className="grid gap-3 md:gap-5 lg:grid-cols-2">
            {offered.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                selected={pkg.id === state.packageId}
                onSelect={() => onChange({ packageId: pkg.id })}
              />
            ))}
          </div>
        )}
      </div>

      <FormField label="Type evenement" labelClassName="mb-2 font-heading text-base md:mb-6 md:text-3xl" error={errors.eventType}>
        {(control) => (
          <input
            {...control}
            type="text"
            value={state.eventType}
            placeholder="Bijv. Bruiloft"
            onChange={(e) => onChange({ eventType: e.target.value })}
          />
        )}
      </FormField>
    </>
  );
}

function PackageCard({ pkg, selected, onSelect }: { pkg: ServicePackage; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`flex h-full flex-col rounded-card border bg-surface p-4 text-left transition-transform duration-base hover:-translate-y-0.5 md:p-6 ${
        selected ? 'border-gold ring-1 ring-gold' : 'border-field hover:border-muted'
      }`}
    >
      <span className={`font-heading text-lg leading-tight md:text-2xl ${selected ? 'text-gold-light' : 'text-white'}`}>
        {pkg.package_name}
      </span>
      <span className="mt-2 text-sm leading-[1.6] text-white md:mt-3 md:text-base">{pkg.description}</span>
      <span className="mt-3 text-base text-gold-light md:mt-4 md:text-lg">
        {formatEuro(pkg.price)} {pkg.price_unit === 'per_cocktail' ? 'per cocktail' : 'per persoon'}
      </span>
      {pkg.price_unit === 'per_cocktail' && (
        <span className="mt-1 text-sm text-prose md:text-base">Vanaf {pkg.min_quantity} cocktails</span>
      )}
    </button>
  );
}
