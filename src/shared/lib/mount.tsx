import { StrictMode, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { DemoBar } from '../../demo/DemoBar';

/** The build fills #root with the page's HTML (scripts/prerender.mjs); the dev server leaves it empty. */
export function mount(page: ReactNode) {
  const root = document.getElementById('root')!;
  const app = <StrictMode>{page}<DemoBar /></StrictMode>;
  if (root.hasChildNodes()) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
