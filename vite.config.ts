import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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

/**
 * Writes dist/admin/sw.js: the template in src/admin/sw with the files the admin
 * page needs and a hash over them, so a changed build is a new version.
 */
function adminServiceWorker(): import('vite').Plugin {
  return {
    name: 'admin-service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle['admin/index.html'];
        if (page?.type !== 'asset') return;
        const html = String(page.source);

        // Follow the page to its scripts and styles, and those to their imports
        // and fonts.
        const files = new Set<string>();
        const visit = (file: string) => {
          const output = bundle[file];
          if (!output || files.has(file)) return;
          files.add(file);
          if (output.type === 'chunk') [...output.imports, ...output.dynamicImports].forEach(visit);
          else if (file.endsWith('.css')) assetsIn(String(output.source)).forEach(visit);
        };
        const assetsIn = (text: string) => text.match(/(?<=\/)assets\/[\w.-]+/g) ?? [];
        assetsIn(html).forEach(visit);

        const list = [...files].sort().map((file) => '/' + file);
        const template = readFileSync(resolve(root, 'src/admin/sw/sw.js'), 'utf8');
        const version = createHash('sha256').update(template + html + list.join()).digest('hex').slice(0, 12);
        this.emitFile({
          type: 'asset',
          fileName: 'admin/sw.js',
          source: template.replace("'__VERSION__'", JSON.stringify(version)).replace("['__FILES__']", JSON.stringify(list, null, 2)),
        });
      },
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [react(), redirectAppRoots(), adminServiceWorker()],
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
