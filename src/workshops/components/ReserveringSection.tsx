import { useRef, useState, type FormEvent } from 'react';
import { Button } from '../../shared/components/Button';
import { ContactText } from '../../shared/components/ContactText';
import { FormNoScript } from '../../shared/components/FormNoScript';
import { SectionHeading } from '../../shared/components/SectionHeading';
import { StepIndicator } from '../../shared/components/StepIndicator';
import type { AvailabilityContext } from '../../shared/lib/availability';
import { EMAIL, TELEFOON } from '../../shared/lib/contact';
import {
  fetchAvailabilityContext, fetchServiceSettings, fetchWorkshopPackages, submitQuoteRequest,
} from '../../shared/lib/data';
import { useFormFocus } from '../../shared/lib/useFormFocus';
import { useResource, withTimeout } from '../../shared/lib/useResource';
import {
  FALLBACK_CONTEXT,
  LEGE_RESERVERING,
  bouwBericht,
  bouwMailtoHref,
  bouwQuoteRequest,
  controleerStap,
  eersteFouteStap,
  heeftBarPakket,
  maakContext,
  type ReserveringForm,
  type Stap,
} from '../lib/reservering';
import { KopieerKnop } from './KopieerKnop';
import { StapContact } from './StapContact';
import { StapWorkshop } from './StapWorkshop';

const STAPPEN = ['Workshop', 'Contact'];
const TITELS: Record<Stap, string> = { 1: 'Jouw workshop', 2: 'Jouw gegevens' };
const STAP_ID = 'reserveren-stap';
const BEDANKT_ID = 'reserveren-bedankt';

async function laadPlanning(): Promise<AvailabilityContext> {
  const [data, settings] = await Promise.all([
    fetchAvailabilityContext(),
    // Without the settings the fixed three days' notice still holds.
    fetchServiceSettings().catch(() => null),
  ]);
  return maakContext(data, settings);
}

export function ReserveringSection() {
  const planningBron = useResource(laadPlanning);
  const pakketBron = useResource(fetchWorkshopPackages);

  const [form, setForm] = useState<ReserveringForm>(LEGE_RESERVERING);
  const [stap, setStap] = useState<Stap>(1);
  /** Mistakes stay quiet until the guest asks for the next step. */
  const [gecontroleerd, setGecontroleerd] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [mislukt, setMislukt] = useState(false);
  const [verstuurd, setVerstuurd] = useState(false);
  const { formRef, titleRef, moveFocus } = useFormFocus();

  // State arrives a render too late for the second click of a double click.
  const onderweg = useRef(false);
  const aanvraagId = useRef<string>(undefined);

  const { resource: planningStatus } = planningBron;
  const { resource: pakketStatus } = pakketBron;
  // Unknown free days do not close the form: the guest can still pick a day and
  // hear from us whether it works.
  const planning =
    planningStatus.status === 'loading' ? 'laden'
    : planningStatus.status === 'error' ? FALLBACK_CONTEXT
    : planningStatus.data;
  const fouten = gecontroleerd ? controleerStap(stap, form, planning) : {};

  function wijzig(deel: Partial<ReserveringForm>) {
    setForm((f) => ({ ...f, ...deel }));
    // Different contents make a different request.
    aanvraagId.current = undefined;
  }

  function toon(volgende: Stap, focus: 'title' | 'error') {
    setStap(volgende);
    setGecontroleerd(focus === 'error');
    setMislukt(false);
    moveFocus(focus);
  }

  function herlaad() {
    if (planningStatus.status === 'error') planningBron.retry();
    if (pakketStatus.status === 'error') pakketBron.retry();
  }

  /** Saves the request for the admin panel. Without a matching package there is
   *  nothing to save it under, and the mail alone has to do. The first step
   *  already said so, and asking again here would only hold up the mail. */
  async function slaOp() {
    if (pakketStatus.status === 'error') return;
    const pakketten = pakketStatus.status === 'ready' ? pakketStatus.data : await withTimeout(fetchWorkshopPackages());
    const aanvraag = bouwQuoteRequest(form, pakketten);
    if (aanvraag === null) return;
    // Older browsers lack randomUUID; the database then makes the id.
    aanvraagId.current ??= crypto.randomUUID?.();
    await withTimeout(submitQuoteRequest({ id: aanvraagId.current, ...aanvraag }));
  }

  /** The row in the admin panel is the record, the mail is the notification. A
   *  failed insert must never cost the guest their reservation, so the mail
   *  opens either way. */
  async function verstuur() {
    onderweg.current = true;
    setBezig(true);
    setMislukt(false);
    try {
      await slaOp();
      setVerstuurd(true);
      moveFocus('title');
    } catch (err) {
      console.error('Reservering opslaan mislukt, mail blijft over', err);
      setMislukt(true);
    }
    window.location.href = bouwMailtoHref(form);
    onderweg.current = false;
    setBezig(false);
  }

  function volgende(e: FormEvent) {
    e.preventDefault();
    if (onderweg.current) return;
    // The free days can arrive late, so step 1 may have gone wrong meanwhile.
    const fout = eersteFouteStap(form, planning);
    if (fout !== null && fout <= stap) toon(fout, 'error');
    else if (stap === 1) toon(2, 'title');
    else void verstuur();
  }

  function opnieuw() {
    wijzig(LEGE_RESERVERING);
    setVerstuurd(false);
    toon(1, 'title');
  }

  const stapProps = { form, fouten, onWijzig: wijzig };

  return (
    <section id="reserveren" className="scroll-mt-24 px-5 py-10 md:px-10 md:py-20">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 md:mb-12">
          <SectionHeading
            eyebrow="Reserveren"
            title="Reserveer een workshop"
            intro="Twee stapjes, dan staat je aanvraag klaar in een mailtje. Je hoeft alleen nog op verzenden te drukken."
          />
        </div>

        <FormNoScript />
        <div ref={formRef} className="js-only scroll-mt-24">
          <StepIndicator id={STAP_ID} steps={STAPPEN} current={stap} />

          <div className="rounded-card border border-white/10 bg-surface p-5 shadow-panel md:p-10">
            {verstuurd ? (
              <div className="py-4 text-center md:py-6">
                <h3 ref={titleRef} tabIndex={-1} aria-describedby={BEDANKT_ID} className="mb-4 font-heading text-2xl text-gold-light outline-none md:text-3xl">
                  Je mailprogramma is geopend
                </h3>
                <div id={BEDANKT_ID} className="mx-auto max-w-md text-balance leading-[1.7] text-prose [overflow-wrap:anywhere]">
                  <p className="text-base md:text-lg">
                    Bedankt {form.naam.trim()}, je aanvraag staat klaar in een mailtje. Druk daar nog op{' '}
                    <span className="font-semibold">verzenden</span>, dan is hij bij ons.
                  </p>
                  <p className="mt-3 text-sm md:text-base">
                    <ContactText>
                      {`Ging je mailprogramma niet open? Kopieer de aanvraag en mail hem naar ${EMAIL}.`}
                    </ContactText>
                  </p>
                </div>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  <KopieerKnop tekst={bouwBericht(form)} />
                  <Button variant="ghost" size="sm" onClick={opnieuw}>Nieuwe aanvraag</Button>
                </div>
              </div>
            ) : (
              <form noValidate onSubmit={volgende}>
                <h3 ref={titleRef} tabIndex={-1} aria-describedby={STAP_ID} className="mb-4 font-heading text-base outline-none md:mb-6 md:text-3xl">
                  {TITELS[stap]}
                </h3>

                {stap === 1 && (
                  <StapWorkshop
                    {...stapProps}
                    planning={planning}
                    pakketten={
                      pakketStatus.status === 'error' ? 'mislukt'
                      : pakketStatus.status === 'ready' && !heeftBarPakket(pakketStatus.data) ? 'leeg'
                      : 'ok'
                    }
                    onHerlaad={herlaad}
                  />
                )}
                {stap === 2 && <StapContact {...stapProps} />}

                {mislukt && (
                  <div className="mt-5 md:mt-6">
                    <p role="alert" className="mb-4 text-base leading-[1.6] text-danger">
                      <ContactText>
                        {`Je aanvraag opslaan is niet gelukt. Verzend het mailtje dat klaarstaat, dan is hij toch bij ons. Zie je geen mailtje? Probeer het opnieuw, mail ${EMAIL} of bel ${TELEFOON}. Alles wat je hebt ingevuld, staat er nog.`}
                      </ContactText>
                    </p>
                    <KopieerKnop tekst={bouwBericht(form)} />
                  </div>
                )}

                <div className="mt-6 flex gap-4 md:mt-10">
                  {stap === 2 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-disabled={bezig}
                      onClick={() => !bezig && toon(1, 'title')}
                      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    >
                      Terug
                    </Button>
                  )}
                  {/* aria-disabled instead of disabled: the button keeps the focus while it waits. */}
                  <Button type="submit" size="sm" aria-disabled={bezig} className={stap === 1 ? 'w-full md:w-auto' : ''}>
                    {stap === 1 ? 'Verder' : bezig ? 'Bezig…' : 'Verstuur aanvraag'}
                  </Button>
                </div>
                {stap === 2 && (
                  <p className="mt-3 text-sm leading-[1.6] text-prose md:text-base">
                    Je mailprogramma opent met de aanvraag erin. Daar druk je nog op verzenden.
                  </p>
                )}
                <p role="status" className="sr-only">{bezig && 'We versturen je aanvraag.'}</p>
              </form>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-base leading-[1.6] text-prose md:mt-5">
          Op locatie, vanaf 15 personen?{' '}
          <a href="/locatie/#offerte" className="text-link">Vraag een offerte aan &rarr;</a>
        </p>
      </div>
    </section>
  );
}
