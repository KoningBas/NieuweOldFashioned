// What a browser does by itself between pages and a single-page app does not:
// put focus on the new screen, start at the top, and return to where you were
// when you go back.

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { applyUpdate } from '../lib/appUpdate';

/** How long going back waits for a list to load before it gives up. */
const RESTORE_MS = 3000;

const positions = new Map<string, number>();

export function useScreenChange() {
  const { pathname, key } = useLocation();
  const navigation = useNavigationType();
  const previous = useRef(pathname);
  const how = useRef(navigation);
  how.current = navigation;

  useLayoutEffect(() => {
    history.scrollRestoration = 'manual';
    const remember = () => { positions.set(key, window.scrollY); };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [key]);

  // Before the effects in which the new screen starts its requests.
  useLayoutEffect(() => {
    if (previous.current !== pathname) applyUpdate();
  }, [pathname]);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });

    const target = how.current === 'POP' ? positions.get(key) ?? 0 : 0;
    window.scrollTo(0, target);
    if (target === 0) return;

    // The list is still loading, so the page is not tall enough yet.
    const observer = new ResizeObserver(() => {
      window.scrollTo(0, target);
      if (Math.abs(window.scrollY - target) < 2) stop();
    });
    const timer = window.setTimeout(stop, RESTORE_MS);
    function stop() {
      observer.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    }
    observer.observe(document.body);
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return stop;
  }, [pathname, key]);
}
