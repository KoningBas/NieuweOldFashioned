import type { ReactNode } from 'react';
import { EMAIL, PLAATS, POSTCODE, ROUTE_URL, STRAAT, TELEFOON, TELEFOON_HREF } from '../../shared/lib/contact';
import { fullHours, type DayHours } from '../../shared/lib/openingHours';

export function HoursAndAddress({ hours }: { hours: DayHours[] }) {
  return (
    <section id="locatie" className="scroll-mt-24 bg-surface px-4 py-16 sm:py-24">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 lg:flex-row">
        <div className="flex w-full flex-col gap-6 lg:w-1/2">
          <div>
            <p className="eyebrow mb-3">Kom langs</p>
            <h2 className="font-heading text-3xl sm:text-4xl tracking-[-0.02em]">Openingstijden</h2>
          </div>

          <dl className="font-body text-base">
            {fullHours(hours).map((row) => (
              <div key={row.label} className="flex items-center justify-between border-b border-line py-2.5 last:border-b-0">
                <dt className="text-prose">{row.label}</dt>
                <dd className={row.time ? 'text-white' : 'text-muted'}>{row.time ?? 'Gesloten'}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-2 flex flex-col items-start gap-1.5">
            <p className="eyebrow">Adres</p>
            <p className="font-body text-base text-prose">{STRAAT}<br />{`${POSTCODE} ${PLAATS}`}</p>
            <ContactLink href={ROUTE_URL}>Plan je route</ContactLink>
          </div>

          <div className="flex flex-col items-start gap-1.5">
            <p className="eyebrow">Contact</p>
            <ContactLink href={TELEFOON_HREF}>{TELEFOON}</ContactLink>
            <ContactLink href={`mailto:${EMAIL}`}>{EMAIL}</ContactLink>
          </div>
        </div>

        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm lg:aspect-auto lg:min-h-[400px] lg:w-1/2">
          <img src="/OldImages/Kaart.png" alt="Gast bladert door de kaart aan een tafel in de bar" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
        </div>
      </div>
    </section>
  );
}

function ContactLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-[44px] items-center rounded font-body text-base text-gold no-underline transition-colors duration-base hover:text-gold-light"
    >
      {children}
    </a>
  );
}
