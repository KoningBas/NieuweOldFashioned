// The service worker and moving to a new version. A new version installs in the
// background and takes over when you open another screen, never while something
// is unsaved.

import { mayReload } from './unsavedWork';

let waiting: ServiceWorker | null = null;
/** Another worker took over; this page still runs the old code. */
let replaced = false;
/** The worker about to take over belongs to the code this page already runs. */
let catchingUp = false;
/** Until when a switch may still reload the page. */
let reloadUntil = 0;

/** The browser holds a switch back while the old worker has work left, at times
 *  for long. Reloading by then would hit someone who is typing. */
const SWITCH_MS = 1000;
/** A reload that gets no newer page (a poor connection) is not repeated sooner. */
const RETRY_MS = 10 * 60_000;
const TRIED_KEY = 'admin-update-tried';

export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker;
  let hadController = worker.controller !== null;

  worker.addEventListener('controllerchange', () => {
    const current = catchingUp || !hadController;
    hadController = true;
    catchingUp = false;
    waiting = null;
    if (current) return;
    if (Date.now() < reloadUntil && mayReload()) window.location.reload();
    else replaced = true;
  });

  worker.register('/admin/sw.js', { scope: '/admin/', updateViaCache: 'none' }).then((registration) => {
    if (registration.waiting) void onWaiting(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const next = registration.installing;
      next?.addEventListener('statechange', () => {
        if (next.state === 'installed' && worker.controller) void onWaiting(next);
      });
    });
    // An installed app can stay open for days.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  }).catch((err) => console.error('Service worker registration failed', err));
}

async function onWaiting(next: ServiceWorker) {
  if (await isThisVersion(next)) {
    // The page came fresh from the server; only the worker lags behind.
    catchingUp = true;
    next.postMessage({ type: 'activate' });
    return;
  }
  waiting = next;
}

function isThisVersion(next: ServiceWorker): Promise<boolean> {
  const paths = [...document.querySelectorAll<HTMLElement>('script[type="module"][src], link[rel="stylesheet"]')]
    .map((el) => new URL(el.getAttribute('src') ?? el.getAttribute('href') ?? '', window.location.href).pathname);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => resolve(e.data === true);
    window.setTimeout(() => resolve(false), 2000);
    next.postMessage({ type: 'has', paths }, [channel.port2]);
  });
}

/** Call when the screen changes, before the new screen starts loading. */
export function applyUpdate() {
  if (!(waiting || replaced) || !mayReload()) return;
  if (replaced) { window.location.reload(); return; }
  if (Date.now() < reloadUntil) return;
  reloadUntil = Date.now() + SWITCH_MS;
  waiting?.postMessage({ type: 'activate' });
  // Not switched in time: a reload fetches the new page past the old worker,
  // and the new one catches up when it can.
  window.setTimeout(() => {
    if (!waiting || !navigator.onLine || !mayReload()) return;
    if (Date.now() - Number(sessionStorage.getItem(TRIED_KEY)) < RETRY_MS) return;
    sessionStorage.setItem(TRIED_KEY, String(Date.now()));
    window.location.reload();
  }, SWITCH_MS);
}
