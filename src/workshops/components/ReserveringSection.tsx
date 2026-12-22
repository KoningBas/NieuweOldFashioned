import { useState, type FormEvent } from 'react';
import { NothingSent, SEND_LABEL } from '../../demo/NothingSent';
import { Button } from '../../shared/components/Button';
import { FormNoScript } from '../../shared/components/FormNoScript';
import { SectionHeading } from '../../shared/components/SectionHeading';
import { StepIndicator } from '../../shared/components/StepIndicator';
import type { AvailabilityContext } from '../../shared/lib/availability';
import {
  fetchAvailabilityContext, fetchServiceSettings, fetchWorkshopPackages,
} from '../../shared/lib/data';
import { useFormFocus } from '../../shared/lib/useFormFocus';
import { useResource } from '../../shared/lib/useResource';
import {
  FALLBACK_CONTEXT,
  LEGE_RESERVERING,
  controleerStap,
  eersteFouteStap,
  heeftBarPakket,
  maakContext,
  type ReserveringForm,
  type Stap,
} from '../lib/reservering';
import { StapContact } from './StapContact';
import { StapWorkshop } from './StapWorkshop';

const STAPPEN = ['Workshop', 'Contact'];
const TITELS: Record<Stap, string> = { 1: 'Jouw workshop', 2: 'Jouw gegevens' };
const STAP_ID = 'reserveren-stap';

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
  const [geprobeerd, setGeprobeerd] = useState(false);
  const { formRef, titleRef, moveFocus } = useFormFocus();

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
    setGeprobeerd(false);
  }

  function toon(volgende: Stap, focus: 'title' | 'error') {
    setStap(volgende);
    setGecontroleerd(focus === 'error');
    setGeprobeerd(false);
    moveFocus(focus);
  }

  function herlaad() {
    if (planningStatus.status === 'error') planningBron.retry();
    if (pakketStatus.status === 'error') pakketBron.retry();
  }

  function volgende(e: FormEvent) {
    e.preventDefault();
    // The free days can arrive late, so step 1 may have gone wrong meanwhile.
    const fout = eersteFouteStap(form, planning);
    if (fout !== null && fout <= stap) toon(fout, 'error');
    else if (stap === 1) toon(2, 'title');
    else setGeprobeerd(true);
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

              <div className="mt-6 flex gap-4 md:mt-10">
                {stap === 2 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toon(1, 'title')}
                  >
                    Terug
                  </Button>
                )}
                <Button type="submit" size="sm" className={stap === 1 ? 'w-full md:w-auto' : ''}>
                  {stap === 1 ? 'Verder' : SEND_LABEL}
                </Button>
              </div>
              {stap === 2 && (
                <NothingSent pressed={geprobeerd} real="Op de echte site opent nu je mailprogramma met de aanvraag erin." />
              )}
            </form>
          </div>
        </div>

        <p className="mt-4 text-center text-base leading-copy text-prose md:mt-5">
          Op locatie, vanaf 15 personen?{' '}
          <a href="/locatie/#offerte" className="text-link">Vraag een offerte aan &rarr;</a>
        </p>
      </div>
    </section>
  );
}
