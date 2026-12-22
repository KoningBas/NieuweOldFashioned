// The same five places three ways: tab bar on a phone, rail on a tablet,
// sidebar with the parts of Beheer from 1024.

import { Link, useLocation } from 'react-router-dom';
import { currentPlace, isUnder, MANAGE_PLACES, PLACES } from './places';
import { useNavCounts } from './navCounts';

function Count({ n, className }: { n: number; className: string }) {
  if (n === 0) return null;
  return (
    <span className={`min-w-5 rounded-full bg-info px-1.5 text-center text-caption font-semibold leading-5 text-surface ${className}`}>
      <span className="sr-only">, </span>{n > 99 ? '99+' : n}<span className="sr-only"> nieuw</span>
    </span>
  );
}

export function TabBar() {
  const { pathname } = useLocation();
  const counts = useNavCounts(pathname);
  const here = currentPlace(pathname);
  return (
    <nav
      aria-label="Hoofdnavigatie"
      className="fixed inset-x-0 bottom-[var(--demo-bar)] z-40 border-t border-line bg-surface-elevated/95 backdrop-blur-md md:hidden print:hidden"
    >
      <ul className="grid h-14 grid-cols-5">
        {PLACES.map(({ to, label, icon: Icon }) => {
          const active = to === here;
          return (
            <li key={to} className="min-w-0">
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-fast focus-visible:-outline-offset-4 ${
                  active ? 'font-semibold text-gold-light' : 'font-medium text-prose active:text-ink'
                }`}
              >
                <Icon size={24} className={active ? 'fill-gold/25' : ''} />
                {label}
                {to === '/aanvragen' && <Count n={counts.newRequests} className="absolute left-1/2 top-1 ml-1.5" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function SideNav() {
  const { pathname } = useLocation();
  const counts = useNavCounts(pathname);
  const here = currentPlace(pathname);
  return (
    <aside className="sticky top-0 hidden h-[calc(100dvh-var(--demo-bar))] w-24 shrink-0 flex-col overflow-y-auto border-r border-line px-2 pb-4 pt-6 md:flex lg:w-60 lg:px-3 print:hidden">
      <p className="mb-6 text-center font-heading text-title font-semibold lg:px-3 lg:text-left lg:text-xl">
        <span aria-hidden="true" className="lg:hidden">T.O.F</span>
        <span className="sr-only lg:not-sr-only">The Old Fashioned</span>
      </p>
      <nav aria-label="Hoofdnavigatie">
        <ul className="flex flex-col gap-1">
          {PLACES.map(({ to, label, icon: Icon }) => {
            const active = to === here;
            // From 1024 the exact part of Beheer is marked in the list below.
            const exact = pathname === to || to !== '/beheer';
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active && exact ? 'page' : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-field px-1 text-caption transition-colors duration-fast lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-body ${
                    active
                      ? `bg-gold/15 font-semibold text-gold-light ${exact ? '' : 'lg:bg-transparent lg:text-ink'}`
                      : 'font-medium text-prose hover:bg-surface-raised hover:text-ink'
                  }`}
                >
                  <Icon size={22} className={`shrink-0 ${active ? `fill-gold/25 ${exact ? '' : 'lg:fill-none'}` : ''}`} />
                  {label}
                  {to === '/aanvragen' && (
                    <Count n={counts.newRequests} className="absolute left-1/2 top-1 ml-2 lg:static lg:ml-auto" />
                  )}
                </Link>
                {to === '/beheer' && (
                  <ul className="mt-1 hidden flex-col gap-1 lg:flex">
                    {MANAGE_PLACES.map((part) => {
                      const open = isUnder(pathname, part.to);
                      return (
                        <li key={part.to}>
                          <Link
                            to={part.to}
                            aria-current={open ? 'page' : undefined}
                            className={`flex min-h-11 items-center rounded-field pl-12 pr-3 text-body transition-colors duration-fast ${
                              open ? 'bg-gold/15 font-semibold text-gold-light' : 'text-prose hover:bg-surface-raised hover:text-ink'
                            }`}
                          >
                            {part.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
