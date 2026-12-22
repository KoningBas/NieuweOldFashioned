import { useState, type FormEvent } from 'react';
import { NothingSent, SEND_LABEL } from '../../../demo/NothingSent';
import { Button } from '../../../shared/components/Button';
import { FormNoScript } from '../../../shared/components/FormNoScript';
import { SectionHeading } from '../../../shared/components/SectionHeading';
import { StepIndicator } from '../../../shared/components/StepIndicator';
import {
  fetchAvailabilityContext, fetchFeaturedPackages, fetchServiceSettings,
} from '../../../shared/lib/data';
import { useFormFocus } from '../../../shared/lib/useFormFocus';
import { useResource } from '../../../shared/lib/useResource';
import { Step1Package } from './Step1Package';
import { Step2Counts } from './Step2Counts';
import { Step3DateLocation } from './Step3DateLocation';
import { Step4Contact } from './Step4Contact';
import {
  EMPTY_REQUEST, firstInvalidStep, STEPS, validateStep, type Planning, type WizardState,
} from './wizard';

const TITLES = ['Kies je pakket', 'Aantal gasten en cocktails', 'Datum, tijd en locatie', 'Jouw gegevens'];
const LAST_STEP = STEPS.length;
const STEP_ID = 'offerte-stap';

async function loadPlanning(): Promise<Planning> {
  const [settings, availability] = await Promise.all([fetchServiceSettings(), fetchAvailabilityContext()]);
  return { ...availability, settings };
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
  const [pressed, setPressed] = useState(false);
  const { formRef, titleRef, moveFocus } = useFormFocus();

  const planningData = planning.resource.status === 'ready' ? planning.resource.data : null;
  const pkg = packages.resource.status === 'ready'
    ? (packages.resource.data.find((p) => p.id === state.packageId) ?? null)
    : null;
  const errors = checked ? validateStep(step, state, { pkg, planning: planningData }) : {};

  function update(patch: Partial<WizardState>) {
    setState((s) => ({ ...s, ...patch }));
    setPressed(false);
  }

  function show(next: number, on: 'title' | 'error') {
    setStep(next);
    setChecked(on === 'error');
    setPressed(false);
    moveFocus(on);
  }

  function next(e: FormEvent) {
    e.preventDefault();
    // Settings can arrive late, so an earlier step may have gone wrong meanwhile.
    const invalid = firstInvalidStep(state, { pkg, planning: planningData });
    if (invalid !== null && invalid <= step) show(invalid, 'error');
    else if (step === LAST_STEP) setPressed(true);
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
        <div ref={formRef} className="js-only scroll-mt-24">
          <StepIndicator id={STEP_ID} steps={STEPS} current={step} />

          <div className="rounded-card border border-white/10 bg-surface p-5 shadow-panel md:p-10">
            <form noValidate onSubmit={next}>
              <h3 ref={titleRef} tabIndex={-1} aria-describedby={STEP_ID} className="mb-4 font-heading text-base outline-none md:mb-6 md:text-3xl">
                {TITLES[step - 1]}
              </h3>

              {step === 1 && <Step1Package {...stepProps} packages={packages.resource} onRetry={packages.retry} />}
              {step === 2 && pkg && <Step2Counts {...stepProps} pkg={pkg} planning={planningData} />}
              {step === 3 && <Step3DateLocation {...stepProps} planning={planning.resource} onRetry={planning.retry} />}
              {step === 4 && <Step4Contact {...stepProps} />}

              <div className="mt-6 flex gap-4 md:mt-10">
                {step > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => show(step - 1, 'title')}
                  >
                    Terug
                  </Button>
                )}
                <Button type="submit" size="sm" className={step === 1 ? 'w-full md:w-auto' : ''}>
                  {step < LAST_STEP ? 'Verder' : SEND_LABEL}
                </Button>
              </div>
              {step === LAST_STEP && <NothingSent pressed={pressed} />}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
