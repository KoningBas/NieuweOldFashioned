// Everything around a screen. It stays mounted while screens change.

import { Outlet, useLocation } from 'react-router-dom';
import { IconOffline } from '../components/icons';
import { useOnline } from '../lib/useOnline';
import { ErrorBoundary } from './ErrorBoundary';
import { SideNav, TabBar } from './Navigation';
import { useScreenChange } from './useScreenChange';

const MAIN_ID = 'inhoud';

export function AppShell() {
  const { pathname } = useLocation();
  const online = useOnline();
  useScreenChange();

  return (
    <div className="min-h-dvh pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] md:flex">
      <a
        href={`#${MAIN_ID}`}
        onClick={(e) => { e.preventDefault(); document.getElementById(MAIN_ID)?.focus(); }}
        className="fixed left-4 top-4 z-50 inline-flex min-h-11 -translate-y-24 items-center rounded-field bg-surface-raised px-4 text-body font-medium text-ink shadow-pop focus:translate-y-0"
      >
        Naar de inhoud
      </a>
      <SideNav />
      <div className="min-w-0 flex-1 pt-[env(safe-area-inset-top)]">
        <div role="status">
          {!online && (
            <p className="flex items-center gap-3 border-b border-line bg-surface-raised px-4 py-2.5 text-small text-ink md:px-6 lg:px-8">
              <IconOffline size={18} className="shrink-0 text-danger" />
              Je bent offline. Opslaan kan weer zodra je verbinding hebt.
            </p>
          )}
        </div>
        <main
          id={MAIN_ID}
          tabIndex={-1}
          className="mx-auto max-w-7xl px-4 pb-[calc(var(--tabbar)+2.5rem)] pt-4 outline-none md:px-6 md:pt-6 lg:px-8"
        >
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <TabBar />
    </div>
  );
}
