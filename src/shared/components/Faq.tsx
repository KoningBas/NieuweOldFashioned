import { useState } from 'react';
import { EMAIL } from '../lib/contact';
import { Button } from './Button';
import { SectionHeading } from './SectionHeading';

export interface FaqItem {
  question: string;
  answer: string;
  cta?: { href: string; label: string };
}

export function Faq({ intro, items }: { intro: string; items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section id="faq" className="py-12 md:py-28 px-6 md:px-10 scroll-mt-24">
      <div className="mx-auto max-w-3xl">
        <SectionHeading eyebrow="Goed om te weten" title="Veelgestelde vragen" intro={intro} />

        <ul className="mt-8 flex flex-col gap-2.5 md:mt-14 md:gap-3">
          {items.map((item, index) => {
            const isOpen = openIndex === index;
            return (
              <li
                key={item.question}
                className="rounded-xl border border-field bg-surface-elevated/40 transition-colors duration-base hover:border-muted"
              >
                <h3>
                  <button
                    type="button"
                    id={`faq-vraag-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-antwoord-${index}`}
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-5 rounded-xl px-5 py-4 text-left md:px-6 md:py-5"
                  >
                    <span className="font-heading text-base md:text-xl leading-snug text-white">{item.question}</span>
                    {/* A plus that turns into a minus. */}
                    <span
                      aria-hidden="true"
                      className={`js-only relative block h-4 w-4 shrink-0 transition-colors duration-base ${isOpen ? 'text-gold-light' : 'text-prose'}`}
                    >
                      <span className="absolute left-0 top-1/2 h-px w-4 -translate-y-1/2 bg-current" />
                      <span
                        className={`absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-current transition-transform duration-slow ease-out ${isOpen ? 'rotate-90 scale-y-0' : ''}`}
                      />
                    </span>
                  </button>
                </h3>

                <div
                  id={`faq-antwoord-${index}`}
                  role="region"
                  aria-labelledby={`faq-vraag-${index}`}
                  className={`faq-panel grid transition-[grid-template-rows] duration-slow ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                >
                  <div className={`overflow-hidden transition-[opacity,visibility] duration-slow ease-out ${isOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}>
                    <div className="px-5 pb-5 md:px-6 md:pb-6">
                      <p className="max-w-[68ch] text-prose text-base md:text-lg leading-copy-lg text-pretty">{item.answer}</p>
                      {item.cta && (
                        <Button variant="ghost" size="sm" href={item.cta.href} className="mt-4">
                          {item.cta.label}
                          <span aria-hidden="true">&rarr;</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 text-center text-prose text-base leading-copy-lg md:mt-10 md:text-lg">
          Staat je vraag er niet bij? Mail{' '}
          <a href={`mailto:${EMAIL}`} className="text-link">{EMAIL}</a>. We reageren doorgaans binnen 24 uur.
        </p>
      </div>
    </section>
  );
}
