interface Props {
  steps: string[];
  /** Counts from 1. */
  current: number;
  /** Id of the hidden "Stap 2 van 4", so a step's title can point to it. */
  id: string;
}

/** The steps of a form with their names: under the numbers on small screens, next to them from 1024px. */
export function StepIndicator({ steps, current, id }: Props) {
  return (
    <div className="mb-6 md:mb-12">
      <p id={id} className="sr-only">Stap {current} van {steps.length}</p>
      {/* Wraps only when the text is enlarged. */}
      <ol className="flex lg:flex-wrap lg:gap-3">
        {steps.map((name, i) => {
          const step = i + 1;
          const active = step === current;
          const done = step < current;
          return (
            <li
              key={name}
              aria-current={active ? 'step' : undefined}
              className="relative flex flex-1 flex-col items-center gap-1.5 text-center last:lg:flex-none lg:flex-row lg:gap-3 lg:px-0"
            >
              <span
                className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-medium transition-colors duration-slow md:h-11 md:w-11 md:text-lg ${
                  active
                    ? 'bg-gold text-on-gold'
                    : done
                      ? 'border border-gold-light/50 bg-gold-light/30 text-gold-light'
                      : 'border border-white/10 bg-white/5 text-prose'
                }`}
              >
                {step}
              </span>
              <span className={`text-sm leading-tight md:text-lg ${active ? 'text-white' : 'text-prose'}`}>{name}</span>
              {step < steps.length && (
                <span
                  aria-hidden="true"
                  className="absolute left-[calc(50%+1.25rem)] top-3.5 h-px w-[calc(100%-2.5rem)] bg-white/10 md:left-[calc(50%+2rem)] md:top-[1.375rem] md:w-[calc(100%-4rem)] lg:static lg:w-auto lg:flex-1"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
