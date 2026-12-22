import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { DemoBar } from './demo/DemoBar';
import { App as Home } from './home/App';
import { App as Locatie } from './locatie/App';
import { App as Privacy } from './privacy/App';
import { App as Workshops } from './workshops/App';

/** The public pages as HTML, keyed by their file in dist. The app at /admin/ is not one of them. */
export function renderPages(): Record<string, string> {
  const pages: Record<string, ReactElement> = {
    'index.html': <Home />,
    'locatie/index.html': <Locatie />,
    'workshops/index.html': <Workshops />,
    'privacy/index.html': <Privacy />,
  };
  return Object.fromEntries(Object.entries(pages).map(([file, page]) => [file, renderToString(<>{page}<DemoBar /></>)]));
}
