import { cp, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

// The homepage is still a plain static file outside the Vite build (see
// CLAUDE.md §2), so it is copied in afterwards. Everything else it needs —
// images, icons, robots.txt — lives in public/ and is copied by Vite itself.
async function copyIfExists(src, dest) {
  if (!existsSync(src)) return;
  await cp(src, dest, { recursive: true });
}

async function main() {
  await mkdir('dist', { recursive: true });
  await copyIfExists('index.html', 'dist/index.html');
}

main();
