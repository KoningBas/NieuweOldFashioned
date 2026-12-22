import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { ContactText } from '../../../shared/components/ContactText';
import { FormNoScript } from '../../../shared/components/FormNoScript';
import { SectionHeading } from '../../../shared/components/SectionHeading';
import { StepIndicator } from '../../../shared/components/StepIndicator';
import { EMAIL, TELEFOON } from '../../../shared/lib/contact';
import {
  fetchAvailabilityContext, fetchFeaturedPackages, fetchServiceSettings, submitQuoteRequest,
} from '../../../shared/lib/data';
import { useResource, withTimeout } from '../../../shared/lib/useResource';
import { Step1Package } from './Step1Package';
import { Step2Counts } from './Step2Counts';
import { Step3DateLocation } from './Step3DateLocation';
import { Step4Contact } from './Step4Contact';
import {
  buildQuoteRequest, EMPTY_REQUEST, firstInvalidStep, STEPS, validateStep, type Planning, type WizardState,
} from './wizard';

const TITLES = ['Kies je pakket', 'Aantal gasten en cocktails', 'Datum, tijd en locatie', 'Jouw gegevens'];
const LAST_STEP = STEPS.length;
const STEP_ID = 'offerte-stap';
const THANKS_ID = 'offerte-bedankt';

async function loadPlanning(): Promise<Planning> {
  const [settings, availability] = await Promise.all([fetchServiceSettings(), fetchAvailabilityContext()]);
  return { ...availability, settings };
}

/** Under the fixed header does not count as in view. */
const HEADER_HEIGHT = 80;
function isInView(el: Element): boolean {
  const { top, bottom } = el.getBoundingClientRect();
  return top >= HEADER_HEIGHT && bottom <= window.innerHeight;
}

/** The first field with a mistake, or the button in the group that has one. */
function focusFirstError(root: HTMLElement) {
  const found = root.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
  const target = found?.matches('[data-invalid]') ? (found.querySelector('button') ?? found) : found;
  target?.focus({ preventScroll: true });
  if (target && !isInView(target)) target.scrollIntoView({ block: 'center' });
}

export function QuoteWizard() {
  // Both on-location services run through this wizard: bartending and the
  // workshop. No pre-selection, since neither is the default. The package's
  // price_unit drives the counts step and the estimate.
  const packages = useResource(fetchFeaturedPackages);
  const planning = useResource(loadPlanning);

  const [state, setState] = useState<WizardState>(EMPTY_REQUEST);
  const [step, setStep] = useState(1);
  /** Mistakes stay quiet until the visitor asks for the next step. */
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  /** Where the focus goes once the next screen is drawn. A new object each time, so asking twice works. */
  const [focus, setFocus] = useState<{ on: 'title' | 'error' } | null>(null);

  const wizard = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // State arrives a render too late for the second click of a double click.
  const sending = useRef(false);
  const requestId = useRef<string>(undefined);

  const planningData = planning.resource.status === 'ready' ? planning.resource.data : null;
  const pkg = packages.resource.status === 'ready'
    ? (packages.resource.data.find((p) => p.id === state.packageId) ?? null)
    : null;
  const errors = checked ? validateStep(step, state, { pkg, planning: planningData }) : {};

  useEffect(() => {
    if (focus === null || !wizard.current) return;
    if (focus.on === 'error') {
      focusFirstError(wizard.current);
      return;
    }
    title.current?.focus({ preventScroll: true });
    if (title.current && !isInView(title.current)) wizard.current.scrollIntoView();
  }, [focus]);

  function update(patch: Partial<WizardState>) {
    setState((s) => ({ ...s, ...patch }));
    // Different contents make a different request.
    requestId.current = undefined;
  }

  function show(next: number, on: 'title' | 'error') {
    setStep(next);
    setChecked(on === 'error');
    setSubmitFailed(false);
    setFocus({ on });
  }

  async function send() {
    sending.current = true;
    setSubmitting(true);
    setSubmitFailed(false);
    try {
      // The date may have been booked or blocked since the page loaded.
      const latest = await withTimeout(loadPlanning());
      planning.replace(latest);
      const invalid = firstInvalidStep(state, { pkg, planning: latest });
      if (invalid !== null || pkg === null) {
        show(invalid ?? 1, 'error');
        return;
      }
      // Older browsers lack randomUUID; the database then makes the id.
      requestId.current ??= crypto.randomUUID?.();
      await withTimeout(submitQuoteRequest({ id: requestId.current, ...buildQuoteRequest(state, pkg, latest.settings) }));
      setSubmitted(true);
      setFocus({ on: 'title' });
    } catch (err) {
      console.error('Failed to submit quote request', err);
      setSubmitFailed(true);
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  function next(e: FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    // Settings can arrive late, so an earlier step may have gone wrong meanwhile.
    const invalid = firstInvalidStep(state, { pkg, planning: planningData });
    if (invalid !== null && invalid <= step) show(invalid, 'error');
    else if (step === LAST_STEP) void send();
    else show(step + 1, 'title');
  }

  const stepProps = { state, errors, onChange: update };

  return (
    <section id="offerte" className="scroll-mt-24 px-5 py-8 md:px-10 md:py-28">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 md:mb-12">
          <SectionHeading eyebrow="Offerte aanvragen" title="Vraag direct een offerte aan" />
        </div>

        <FormNoScript />
        <div ref={wizard} className="js-only scroll-mt-24">
          <StepIndicator id={STEP_ID} steps={STEPS} current={step} />

          <div className="rounded-card border border-white/10 bg-surface p-5 shadow-panel md:p-10">
            {submitted ? (
              <div className="py-10 text-center">
                <h3 ref={title} tabIndex={-1} aria-describedby={THANKS_ID} className="mb-4 font-heading text-3xl text-gold-light outline-none">
                  Je aanvraag is binnen
                </h3>
                <p id={THANKS_ID} className="mx-auto max-w-md text-balance text-lg leading-[1.7] text-white [overflow-wrap:anywhere]">
                  Bedankt, {state.fullName.trim()}. We hebben je aanvraag ontvangen en nemen zo snel mogelijk contact met je op.
                </p>
              </div>
            ) : (
              <form noValidate onSubmit={next}>
                <h3 ref={title} tabIndex={-1} aria-describedby={STEP_ID} className="mb-4 font-heading text-base outline-none md:mb-6 md:text-3xl">
                  {TITLES[step - 1]}
                </h3>

                {step === 1 && <Step1Package {...stepProps} packages={packages.resource} onRetry={packages.retry} />}
                {step === 2 && pkg && <Step2Counts {...stepProps} pkg={pkg} planning={planningData} />}
                {step === 3 && <Step3DateLocation {...stepProps} planning={planning.resource} onRetry={planning.retry} />}
                {step === 4 && <Step4Contact {...stepProps} />}

                {submitFailed && (
                  <p role="alert" className="mt-5 text-base leading-[1.6] text-danger md:mt-6">
                    <ContactText>
                      {`Het versturen is niet gelukt. Alles wat je hebt ingevuld, staat er nog. Probeer het opnieuw, mail ${EMAIL} of bel ${TELEFOON}.`}
                    </ContactText>
                  </p>
                )}

                <div className="mt-6 flex gap-4 md:mt-10">
                  {step > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-disabled={submitting}
                      onClick={() => !submitting && show(step - 1, 'title')}
                      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    >
                      Terug
                    </Button>
                  )}
                  {/* aria-disabled instead of disabled: the button keeps the focus while it waits. */}
                  <Button type="submit" size="sm" aria-disabled={submitting} className={step === 1 ? 'w-full md:w-auto' : ''}>
                    {step < LAST_STEP ? 'Verder' : submitting ? 'Versturen…' : 'Verstuur aanvraag'}
                  </Button>
                </div>
                <p role="status" className="sr-only">{submitting && 'We versturen je aanvraag.'}</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
