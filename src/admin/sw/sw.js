/* global self, caches, fetch, clients, URL, Request, setTimeout */
// Service worker for /admin/. The build (adminServiceWorker in vite.config.ts)
// fills in the two constants and writes dist/admin/sw.js.
//
// It stores the app itself and nothing else. Requests to the database are never
// touched, so no customer data ends up on the device.

const VERSION = '__VERSION__';
const FILES = ['__FILES__'];

const PREFIX = 'tof-admin-';
const CACHE = PREFIX + VERSION;
const SHELL = '/admin/';
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll([
      // Past the HTTP cache, so the shell and its files are from one build.
      new Request(SHELL, { cache: 'reload' }),
      ...FILES,
    ])),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
    await clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'activate') self.skipWaiting();
  if (event.data?.type === 'has') event.ports[0].postMessage(event.data.paths.every((path) => FILES.includes(path)));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    if (url.pathname.startsWith(SHELL)) event.respondWith(page(request));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(asset(request));
  }
});

async function page(request) {
  const network = fetch(request);
  // Handled below; this keeps a late failure out of the console.
  network.catch(() => {});
  const shell = await caches.match(SHELL, { cacheName: CACHE });
  if (!shell) return network;
  try {
    const timeout = new Promise((resolve) => { setTimeout(resolve, NETWORK_TIMEOUT_MS); });
    const response = await Promise.race([network, timeout]);
    return response && response.status < 500 ? response : shell;
  } catch {
    return shell;
  }
}

async function asset(request) {
  return (await caches.match(request, { cacheName: CACHE })) ?? fetch(request);
}
