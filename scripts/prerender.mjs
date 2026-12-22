// Writes the public pages into the built HTML, so visitors and crawlers without
// JavaScript get the text. Runs after `vite build`; pass the output directory if
// it is not dist. The browser takes this HTML over with hydrateRoot
// (src/shared/lib/mount.tsx).

import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = path.resolve(ROOT, process.argv[2] ?? 'dist');
// Inside node_modules, so the bundle finds react.
const TEMP = path.join(ROOT, 'node_modules', '.prerender');
const EMPTY_ROOT = '<div id="root"></div>';

try {
  await build({
    root: ROOT,
    logLevel: 'warn',
    build: { ssr: 'src/prerender.tsx', outDir: TEMP, emptyOutDir: true, copyPublicDir: false },
  });
  const { renderPages } = await import(pathToFileURL(path.join(TEMP, 'prerender.js')).href);

  for (const [file, html] of Object.entries(renderPages())) {
    const target = path.join(DIST, file);
    const shell = await readFile(target, 'utf8');
    if (!shell.includes(EMPTY_ROOT)) throw new Error(`${file} has no empty #root to fill`);
    // React puts the hero photo's preload in front of the page; it belongs in the head.
    const [preloads] = html.match(/^(?:<link rel="preload"[^>]*>)*/);
    const page = html.slice(preloads.length);
    // Functions, because $ has a meaning in a replacement string.
    const filled = shell
      .replace('</head>', () => `${preloads}</head>`)
      .replace(EMPTY_ROOT, () => `<div id="root">${page}</div>`);
    await writeFile(target, filled);
    console.log(`prerendered ${file} (${Math.round(html.length / 1024)} kB)`);
  }
} finally {
  await rm(TEMP, { recursive: true, force: true });
}
