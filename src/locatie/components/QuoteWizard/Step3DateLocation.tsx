import { useId, useRef } from 'react';
import type { Resource } from '../../../shared/lib/useResource';
import { Calendar } from '../../../shared/components/Calendar';
import { FieldError, FormField } from '../../../shared/components/FormField';
import { LoadError } from '../../../shared/components/LoadError';
import { EMAIL, TELEFOON } from '../../../shared/lib/contact';
import { formatDateLongNL, parseDateOnly } from '../../../shared/lib/format';
import type { Planning, StepProps } from './wizard';

interface Props extends StepProps {
  planning: Resource<Planning>;
  onRetry: () => void;
}

export function Step3DateLocation({ state, errors, onChange, planning, onRetry }: Props) {
  const dateGroup = useRef<HTMLDivElement>(null);
  const id = useId();
  const { eventDate } = state;
  const failed = planning.status === 'error';

  // The bar's usual hours on the chosen weekday. Only a hint: the visitor may pick any time.
  const dayRule = planning.status === 'ready' && eventDate !== ''
    ? planning.data.availability.find((a) => a.weekday === parseDateOnly(eventDate).getDay() && a.is_available)
    : undefined;

  return (
    <div className="grid gap-5 md:gap-8 lg:grid-cols-2">
      <div
        ref={dateGroup}
        tabIndex={-1}
        role="group"
        aria-labelledby={`${id}-label`}
        data-invalid={failed && errors.eventDate ? '' : undefined}
        className="outline-none"
      >
        <p id={`${id}-label`} className="mb-2 text-sm text-white md:mb-3 md:text-lg lg:sr-only">Evenementdatum</p>
        {planning.status === 'error' ? (
          <LoadError
            message={`De vrije dagen laden niet, dus een datum kiezen lukt nog niet. Probeer het opnieuw, mail ${EMAIL} of bel ${TELEFOON}.`}
            onRetry={() => {
              // The button goes away, so the focus moves to where the calendar appears.
              dateGroup.current?.focus();
              onRetry();
            }}
          />
        ) : (
          <>
            {/* Edge to edge in the card on a phone, so seven days of 44px fit. */}
            <div className="-mx-5 sm:mx-0">
              <Calendar
                value={eventDate}
                onChange={(value) => onChange({ eventDate: value })}
                ctx={planning.status === 'ready' ? planning.data : null}
                invalid={errors.eventDate !== undefined}
                describedBy={errors.eventDate ? `${id}-error` : undefined}
              />
            </div>
            {errors.eventDate && <FieldError id={`${id}-error`}>{errors.eventDate}</FieldError>}
            <p role="status" className={`text-base text-white ${errors.eventDate ? '' : 'mt-3 min-h-[1.5em]'}`}>
              {planning.status === 'loading' && <span className="text-prose">De vrije dagen laden…</span>}
              {planning.status === 'ready' && eventDate !== '' && !errors.eventDate && (
                <>Gekozen: <span className="text-gold-light">{formatDateLongNL(eventDate)}</span></>
              )}
            </p>
          </>
        )}
      </div>

      <div className="flex flex-col gap-4 md:gap-5">
        <div className="grid gap-4 lg:grid-cols-2">
          <FormField label="Plaats" error={errors.eventCity}>
            {(control) => (
              <input
                {...control}
                type="text"
                autoComplete="address-level2"
                value={state.eventCity}
                onChange={(e) => onChange({ eventCity: e.target.value })}
              />
            )}
          </FormField>
          <FormField label="Postcode" error={errors.eventPostcode}>
            {(control) => (
              <input
                {...control}
                type="text"
                autoComplete="postal-code"
                value={state.eventPostcode}
                onChange={(e) => onChange({ eventPostcode: e.target.value })}
              />
            )}
          </FormField>
        </div>

        <FormField
          label="Begintijd"
          error={errors.eventTime}
          hint={dayRule && `Meestal ${dayRule.start_time.slice(0, 5)}–${dayRule.end_time.slice(0, 5)}`}
        >
          {(control) => (
            <input
              {...control}
              type="time"
              value={state.eventTime}
              onChange={(e) => onChange({ eventTime: e.target.value })}
            />
          )}
        </FormField>
      </div>
    </div>
  );
}
