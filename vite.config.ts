import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

const root = fileURLToPath(new URL('.', import.meta.url));

// The admin app is a client-side router (BrowserRouter, basename="/admin"), but the
// dev server is appType: 'mpa' and so has no SPA fallback. Client-side navigation to
// /admin/aanvragen/:id works; a full reload of that URL 404s, and Vite triggers a full
// reload on its own whenever the dev server restarts. Prod already rewrites via
// vercel.json — this gives dev the same behaviour.
const SPA_ROOTS = ['admin'];
const APP_ROOTS = ['admin', 'locatie', 'workshops', 'privacy'];

function redirectAppRoots() {
  return {
    name: 'redirect-app-roots',
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '/';
        const pathname = url.split('?')[0].split('#')[0];
        const bare = pathname.replace(/^\//, '');

        if (APP_ROOTS.includes(bare)) {
          res.writeHead(301, { Location: '/' + bare + '/' + url.slice(pathname.length) });
          res.end();
          return;
        }

        const app = SPA_ROOTS.find((name) => pathname.startsWith('/' + name + '/'));
        const method = req.method ?? 'GET';
        const accepts = String(req.headers.accept ?? '').includes('text/html');
        const isFile = /\.[^/]+$/.test(pathname);

        // Only bare, html-accepting page requests are rewritten. Anything with a file
        // extension is a real asset and must keep 404ing so the missing file is visible.
        if (app && accepts && !isFile && (method === 'GET' || method === 'HEAD')) {
          req.url = '/' + app + '/index.html';
        }
        next();
      });
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [react(), redirectAppRoots()],
  // The footer's year in the prerendered HTML, and in the browser until it knows better.
  define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        locatie: resolve(root, 'locatie/index.html'),
        workshops: resolve(root, 'workshops/index.html'),
        admin: resolve(root, 'admin/index.html'),
        privacy: resolve(root, 'privacy/index.html'),
      },
    },
  },
  test: {
    environment: 'node',
  },
});
