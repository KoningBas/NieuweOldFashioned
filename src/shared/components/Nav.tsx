import { useEffect, useRef, useState, type CSSProperties, type FocusEvent } from 'react';
import { PLAATS, STRAAT, TELEFOON, TELEFOON_HREF } from '../lib/contact';
import { Button } from './Button';

export type NavPage = 'bar' | 'workshops' | 'locatie';

/** `short` is what fits next to the name below 768px. */
type Cta = { href: string; label: string; short: string };

const LINKS: { href: string; label: string; page: NavPage }[] = [
  { href: '/', label: 'De Bar', page: 'bar' },
  { href: '/workshops/', label: 'Workshops', page: 'workshops' },
  { href: '/locatie/', label: 'Op Locatie', page: 'locatie' },
];

/** Where the links fit next to the name and the button: Tailwind's `lg`, also used in nav.css. */
const DESKTOP = '(min-width: 1024px)';

// The name sits in the middle of the screen. On a phone with a button in the
// header there is no room for that, so it sits between the two buttons.
const CENTRED = 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2';
const CENTRED_FROM_SM = 'sm:absolute sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2';

/** Staggers the rows of the mobile menu. */
const row = (index: number) => ({ '--i': index }) as CSSProperties;

export function Nav({ active, cta }: { active: NavPage; cta?: Cta }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const desktop = window.matchMedia(DESKTOP);
    const onWiden = () => setOpen(false);

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onWiden);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onWiden);
    };
  }, [open]);

  /** Tabbing on past the menu lands on the page behind it, so the menu makes way. */
  function onBlur(e: FocusEvent<HTMLDivElement>) {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  }

  const close = () => setOpen(false);

  return (
    <>
      <a href="#hoofdinhoud" className="skip-link">Naar de inhoud</a>

      <div className="contents" onBlur={onBlur}>
        <header
          className={`site-header sticky top-0 z-50 flex w-full justify-center ${scrolled ? 'scrolled' : ''} ${open ? 'menu-open' : ''}`}
        >
          <div className="nav-inner relative grid w-full max-w-[1600px] items-center px-3 sm:px-6">
            <div className="flex items-center">
              <button
                ref={menuButton}
                type="button"
                className="nav-btn js-only flex h-11 w-11 flex-col items-center justify-center gap-1 rounded-control max-[374px]:-ml-2 lg:hidden"
                aria-label={open ? 'Menu sluiten' : 'Menu openen'}
                aria-expanded={open}
                aria-controls="mobile-menu"
                onClick={() => setOpen(!open)}
              >
                <span className="hb-bar" />
                <span className="hb-bar" />
                <span className="hb-bar" />
              </button>
              <a href="/" className="hidden h-11 items-center whitespace-nowrap rounded font-heading text-xl tracking-snug text-white no-underline lg:flex">
                The Old Fashioned
              </a>
            </div>

            <nav aria-label="Hoofdnavigatie" className="flex items-center justify-center">
              <a
                href="/"
                className={`flex h-11 items-center whitespace-nowrap rounded font-heading text-sm tracking-snug text-white no-underline min-[375px]:text-brand sm:text-lg lg:hidden ${cta ? CENTRED_FROM_SM : CENTRED}`}
              >
                The Old Fashioned
              </a>
              <ul className="hidden items-center gap-1 lg:flex">
                {LINKS.map((link) => (
                  <li key={link.page}>
                    <a
                      href={link.href}
                      aria-current={link.page === active ? 'page' : undefined}
                      className={`nav-btn nav-link flex min-h-[44px] items-center rounded-control px-3 font-body text-base no-underline ${link.page === active ? 'is-active text-gold-light' : 'text-white'}`}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* The homepage has no CTA: the whole page is the pitch. */}
            <div className="flex items-center justify-end">
              {cta && (
                <Button size="sm" href={cta.href} onClick={close} className="whitespace-nowrap max-[374px]:px-3">
                  <span className="md:hidden">{cta.short}</span>
                  <span className="hidden md:inline">{cta.label}</span>
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Mouse and touch only: the keyboard has Escape and the menu button. */}
        <div
          className={`mobile-backdrop fixed inset-0 z-30 bg-black/55 lg:hidden ${open ? 'open' : ''}`}
          onClick={close}
          aria-hidden="true"
        />

        <nav id="mobile-menu" aria-label="Menu" className={`mobile-menu lg:hidden ${open ? 'open' : ''}`}>
          <ul>
            {LINKS.map((link, i) => (
              <li key={link.page} className="menu-row" style={row(i)}>
                <a
                  href={link.href}
                  aria-current={link.page === active ? 'page' : undefined}
                  onClick={close}
                  className={`menu-link font-heading ${link.page === active ? 'is-active' : ''}`}
                >
                  <span>{link.label}</span>
                </a>
              </li>
            ))}
          </ul>

          {cta && (
            <div className="menu-row mt-4" style={row(LINKS.length)}>
              <Button size="sm" href={cta.href} onClick={close} className="w-full">{cta.label}</Button>
            </div>
          )}

          <div className="menu-row mt-4 border-t border-line pt-2" style={row(LINKS.length + 1)}>
            <a href={TELEFOON_HREF} onClick={close} className="menu-foot">
              <span className="text-gold">{TELEFOON}</span>
              <span aria-hidden="true">·</span>
              <span>Bel de bar</span>
            </a>
            <a href="/#locatie" onClick={close} className="menu-foot">
              <span>{`${STRAAT}, ${PLAATS}`}</span>
              <span aria-hidden="true">·</span>
              <span className="text-gold">Openingstijden</span>
            </a>
          </div>
        </nav>
      </div>
    </>
  );
}
