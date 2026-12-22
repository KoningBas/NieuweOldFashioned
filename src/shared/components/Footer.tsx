import type { ReactNode } from 'react';
import {
  ADRES, EMAIL, FACEBOOK, INSTAGRAM, NIX18, ROUTE_URL, TELEFOON, TELEFOON_HREF,
} from '../lib/contact';
import { compactHours, type DayHours } from '../lib/openingHours';
import { useHydrated } from '../lib/useHydrated';

/** The homepage closes with its opening hours, the other pages with how to get in touch. */
type Props = { page: 'bar'; hours: DayHours[] } | { page: 'workshops' | 'locatie'; hours?: undefined };

const LINKS: Record<Props['page'], { href: string; label: string }[]> = {
  bar: [
    { href: '#over-ons', label: 'De Bar' },
    { href: '/workshops/', label: 'Cocktailworkshops' },
    { href: '/locatie/', label: 'Cocktails op Locatie' },
    { href: '#bartending', label: 'Bartending op Locatie' },
    { href: '#workshops', label: 'Workshops in de Bar' },
    { href: '#locatie', label: 'Openingstijden & Locatie' },
  ],
  workshops: [
    { href: '/', label: 'Home' },
    { href: '/locatie/', label: 'Cocktails op Locatie' },
    { href: '#zo-werkt-het', label: 'Zo werkt een workshop' },
    { href: '#arrangementen', label: 'Bites & Streetfood' },
    { href: '#reserveren', label: 'Reserveer een workshop' },
  ],
  locatie: [
    { href: '/', label: 'Home' },
    { href: '/workshops/', label: 'Cocktailworkshops' },
    { href: '#onze-aanpak', label: 'Zo werken wij' },
    { href: '#cocktailkaart', label: 'De cocktailkaart' },
    { href: '#offerte', label: 'Vraag een offerte aan' },
  ],
};

export function Footer({ page, hours }: Props) {
  // The HTML is from the day of the build; after New Year the browser corrects it.
  const year = useHydrated() ? new Date().getFullYear() : __BUILD_YEAR__;
  const mail = `mailto:${EMAIL}${page === 'workshops' ? '?subject=Workshop%20reserveren' : ''}`;

  return (
    <footer className="w-full border-t border-line bg-surface font-body text-base text-prose">
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 py-12 lg:grid-cols-3 lg:px-8">
        <div className="flex flex-col gap-5">
          <span className="font-heading text-2xl text-white tracking-[-0.01em]">The Old Fashioned</span>
          <p className="leading-relaxed">
            Premium cocktailbar in het centrum van Rijssen.<br />{ADRES}.
          </p>
          <div className="flex items-center gap-4">
            <SocialLink href={INSTAGRAM} label="Instagram">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
            </SocialLink>
            <SocialLink href={FACEBOOK} label="Facebook">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" /></svg>
            </SocialLink>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="font-heading text-lg text-white">Navigatie</h3>
          <ul className="flex flex-col">
            {LINKS[page].map((link) => (
              <li key={link.href}><FooterLink href={link.href}>{link.label}</FooterLink></li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="font-heading text-lg text-white">{hours ? 'Openingstijden' : 'Contact'}</h3>
          {hours && (
            <dl className="flex flex-col gap-1.5">
              {compactHours(hours).map((row) => (
                <div key={row.label} className="flex justify-between gap-4">
                  <dt className="text-muted">{row.label}</dt>
                  <dd className={row.time ? '' : 'text-muted'}>{row.time ?? 'Gesloten'}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="flex flex-col items-start">
            <FooterLink href={TELEFOON_HREF}>{TELEFOON}</FooterLink>
            <FooterLink href={mail}>{EMAIL}</FooterLink>
            {page !== 'bar' && <FooterLink href={ROUTE_URL}>Plan je route</FooterLink>}
          </div>
          {page === 'workshops' && (
            <p className="leading-relaxed">
              Reserveer je workshop via het <a href="#reserveren" className="text-link">reserveringsformulier</a>, tot
              drie dagen van tevoren. We reageren doorgaans binnen 24 uur.
            </p>
          )}
          {page === 'locatie' && (
            <p className="leading-relaxed">
              Vraag vrijblijvend een offerte aan. We reageren doorgaans binnen 24 uur.
            </p>
          )}
          {page !== 'bar' && (
            <p className="leading-relaxed">Volg ons op Instagram &amp; Facebook voor sfeerbeelden en updates.</p>
          )}
        </div>
      </div>

      {/* Three items only fit on one line from 1024px up; below that they stack,
          so neither the copyright nor the NIX18 line breaks mid-sentence. */}
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-x-6 gap-y-1 border-t border-line px-4 py-4 lg:flex-row">
        <p className="text-center lg:text-left">&copy; {year} The Old Fashioned. Alle rechten voorbehouden.</p>
        <p className="whitespace-nowrap text-muted">{NIX18}</p>
        <FooterLink href="/privacy/">Privacyverklaring</FooterLink>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-11 items-center rounded no-underline transition-colors duration-base hover:text-gold-light"
    >
      {children}
    </a>
  );
}

function SocialLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <a
      href={href}
      aria-label={label}
      className="-m-2.5 grid h-11 w-11 place-items-center rounded text-white transition-colors duration-base hover:text-gold-light"
    >
      {children}
    </a>
  );
}
