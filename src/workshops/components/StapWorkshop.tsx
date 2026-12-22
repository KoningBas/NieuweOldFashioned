import { useId, useRef } from 'react';
import { Calendar } from '../../shared/components/Calendar';
import { ContactText } from '../../shared/components/ContactText';
import { FieldError, FormField } from '../../shared/components/FormField';
import { LoadError } from '../../shared/components/LoadError';
import type { AvailabilityContext } from '../../shared/lib/availability';
import { EMAIL, TELEFOON } from '../../shared/lib/contact';
import { formatDateLongNL } from '../../shared/lib/format';
import {
  ARRANGEMENTEN,
  FALLBACK_CONTEXT,
  MIN_PERSONEN,
  barTijdvenster,
  normaliseerTijd,
  type Arrangement,
  type StapProps,
} from '../lib/reservering';

interface Props extends StapProps {
  planning: AvailabilityContext | 'laden';
  /** The packages turn the reservation into a row for the bar; without them only the mail is left. */
  pakketten: 'ok' | 'mislukt' | 'leeg';
  onHerlaad: () => void;
}

export function StapWorkshop({ form, fouten, onWijzig, planning, pakketten, onHerlaad }: Props) {
  const keuzes = useRef<HTMLFieldSetElement>(null);
  const datumGroep = useRef<HTMLDivElement>(null);
  const id = useId();

  const onbekendeDagen = planning === FALLBACK_CONTEXT;
  const venster = form.waar === 'bar' && planning !== 'laden' ? barTijdvenster(form.datum, planning.availability) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
      <div className="flex min-w-0 flex-col gap-5">
        <fieldset
          ref={keuzes}
          tabIndex={-1}
          aria-describedby={fouten.arrangement ? `${id}-arrangement` : undefined}
          data-invalid={fouten.arrangement ? '' : undefined}
          className="min-w-0 outline-none"
        >
          <legend className="mb-2 text-sm text-white md:mb-3 md:text-lg">Arrangement</legend>
          <div className="grid grid-cols-2 gap-2 md:gap-3">
            {(Object.keys(ARRANGEMENTEN) as Arrangement[]).map((naam) => (
              <KeuzeKaart
                key={naam}
                naam={naam}
                gekozen={form.arrangement === naam}
                onKies={() => onWijzig({ arrangement: naam })}
              />
            ))}
          </div>
          {fouten.arrangement && <FieldError id={`${id}-arrangement`}>{fouten.arrangement}</FieldError>}
          {/* When the free days are missing too, one message with one button is enough. */}
          {pakketten === 'mislukt' && !onbekendeDagen && (
            <div className="mt-3">
              <LoadError
                message={`De arrangementen laden niet goed. Je kunt wel verder: je aanvraag komt dan alleen via je mailtje bij ons. Probeer het opnieuw, mail ${EMAIL} of bel ${TELEFOON}.`}
                onRetry={() => {
                  // The button goes away, so the focus moves to the choice it belongs to.
                  keuzes.current?.focus();
                  onHerlaad();
                }}
              />
            </div>
          )}
          {pakketten === 'leeg' && (
            <p role="status" className="mt-3 text-sm leading-[1.6] text-prose md:text-base">
              <ContactText>
                {`Je aanvraag komt nu alleen via je mailtje bij ons. Liever direct contact? Mail ${EMAIL} of bel ${TELEFOON}.`}
              </ContactText>
            </p>
          )}
        </fieldset>

        <div ref={datumGroep} tabIndex={-1} role="group" aria-labelledby={`${id}-datum`} className="outline-none">
          <p id={`${id}-datum`} className="mb-2 text-sm text-white md:mb-3 md:text-lg">Datum</p>
          {onbekendeDagen && (
            <div className="mb-4">
              <LoadError
                message={`De vrije dagen laden niet. Probeer het opnieuw, of kies zelf een dag: wij laten je weten of die vrij is. Je kunt ook mailen naar ${EMAIL} of bellen naar ${TELEFOON}.`}
                onRetry={() => {
                  datumGroep.current?.focus();
                  onHerlaad();
                }}
              />
            </div>
          )}
          {/* Edge to edge in the card on a phone, so seven days of 44px fit. */}
          <div className="-mx-5 sm:mx-0">
            <Calendar
              value={form.datum}
              onChange={(datum) => onWijzig({ datum })}
              ctx={planning === 'laden' ? null : planning}
              compact
              invalid={fouten.datum !== undefined}
              describedBy={fouten.datum ? `${id}-datum-fout` : undefined}
              legend={!onbekendeDagen}
            />
          </div>
          {fouten.datum && <FieldError id={`${id}-datum-fout`}>{fouten.datum}</FieldError>}
          <p role="status" className={`text-base text-white ${fouten.datum ? '' : 'mt-3 min-h-[1.5em]'}`}>
            {planning === 'laden' && <span className="text-prose">De vrije dagen laden…</span>}
            {planning !== 'laden' && form.datum !== '' && !fouten.datum && (
              <>Gekozen: <span className="text-gold-light">{formatDateLongNL(form.datum)}</span></>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 md:gap-5">
        {/* The rule for these two fields is the placeholder: it sits in the box
            the guest is about to fill in. */}
        <FormField
          label="Aantal personen"
          error={fouten.personen}
          hint={
            form.waar === 'bar'
              ? `In de bar starten we vanaf ${MIN_PERSONEN.bar} personen.`
              : `Op locatie werken we vanaf ${MIN_PERSONEN.locatie} personen.`
          }
          hintHidden
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={MIN_PERSONEN[form.waar]}
              value={form.personen}
              placeholder={`Vanaf ${MIN_PERSONEN[form.waar]} personen`}
              onChange={(e) => onWijzig({ personen: e.target.value })}
            />
          )}
        </FormField>

        <FormField
          label="Begintijd"
          error={fouten.tijd}
          hint={
            form.waar === 'locatie'
              ? 'Op locatie kies je de begintijd zelf, bijvoorbeeld 19:00.'
              : venster === null
                ? 'Kies eerst een datum.'
                : venster.start === '00:00'
                  ? `Starten kan uiterlijk om ${venster.eind}.`
                  : `Starten kan tussen ${venster.start} en ${venster.eind}.`
          }
          hintHidden
        >
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="numeric"
              maxLength={5}
              autoComplete="off"
              value={form.tijd}
              placeholder={
                venster === null
                  ? 'Bijv. 19:00'
                  : venster.start === '00:00'
                    ? `Uiterlijk ${venster.eind}`
                    : `Tussen ${venster.start} en ${venster.eind}`
              }
              onChange={(e) => onWijzig({ tijd: e.target.value })}
              onBlur={() => {
                // '1900' and '19.00' are what people actually type; tidy the field
                // up once they leave it rather than fight them while they type.
                const tijd = normaliseerTijd(form.tijd);
                if (tijd !== null && tijd !== form.tijd) onWijzig({ tijd });
              }}
            />
          )}
        </FormField>

        {/* Next to the calendar it grows, so both columns end on the same line. */}
        <FormField label="Bericht" optional className="flex flex-1 flex-col">
          {(control) => (
            <textarea
              {...control}
              rows={4}
              value={form.bericht}
              placeholder="Bijvoorbeeld: twee gasten drinken geen alcohol."
              onChange={(e) => onWijzig({ bericht: e.target.value })}
              className={`${control.className} flex-1 resize-none`}
            />
          )}
        </FormField>
      </div>
    </div>
  );
}

function KeuzeKaart({ naam, gekozen, onKies }: { naam: Arrangement; gekozen: boolean; onKies: () => void }) {
  const { prijs, duur } = ARRANGEMENTEN[naam];
  return (
    <button
      type="button"
      aria-pressed={gekozen}
      onClick={onKies}
      className={`rounded-card border bg-surface px-3 py-2.5 text-left transition-colors duration-base md:px-4 md:py-3 ${
        gekozen ? 'border-gold shadow-selected' : 'border-field hover:border-muted'
      }`}
    >
      <span className={`block font-heading text-sm leading-tight md:text-xl ${gekozen ? 'text-gold-light' : 'text-white'}`}>
        {naam}
      </span>
      <span className={`mt-1 block text-sm md:text-base ${gekozen ? 'text-gold-light' : 'text-prose'}`}>{prijs}</span>
      <span className="block text-sm text-prose md:text-base">{duur}</span>
    </button>
  );
}
