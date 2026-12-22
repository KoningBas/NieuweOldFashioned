// Reports colours, sizes and motion that bypass the design tokens
// (src/styles/tokens.css + tailwind.preset.js). Run with: npm run check:tokens
//
// Files that still have to be converted are listed per track in
// tokens-pending.site.json (public pages, src/shared/components) and
// tokens-pending.app.json (src/admin, src/shared/lib). A listed file must still
// have hits: once it is clean, take it off the list so it stays clean.

import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PENDING = ['scripts/tokens-pending.site.json', 'scripts/tokens-pending.app.json'];

const COLOUR_UTILITY =
  '(?:text|bg|border(?:-[trblxyse])?|ring|ring-offset|outline|divide|fill|stroke|accent|caret|decoration|placeholder|from|via|to|shadow)';
const VALUE_UTILITY =
  '(?:text|bg|border(?:-[trblxyse])?|ring|ring-offset|outline|outline-offset|divide|fill|stroke|accent|caret|decoration|placeholder|from|via|to' +
  '|shadow|drop-shadow|rounded(?:-[trblse]{1,2})?|(?:scroll-)?[pm][trblxyse]?|gap(?:-[xy])?|space-[xy]|duration|delay|ease)';
const PALETTE =
  '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)';

const RULES = [
  { rule: 'hex colour', pattern: /(?<![&\w])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/gi },
  // rgb(var(--c-gold) / 0.4) is how CSS uses a token, so that form is fine.
  { rule: 'colour function', pattern: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!\s*var\(--c-)/gi },
  { rule: 'default palette class', pattern: new RegExp(`(?<![\\w-])${COLOUR_UTILITY}-${PALETTE}-\\d{2,3}\\b`, 'g') },
  {
    rule: 'arbitrary value',
    pattern: new RegExp(`(?<![\\w-])-?${VALUE_UTILITY}-\\[([^\\]\\s]+)\\]`, 'g'),
    // A lone token, or a sum with a safe area, cannot be written any other way.
    allow: (match) => /^var\(--[\w-]+\)$/.test(match[1]) || /(?:calc|env)\(/.test(match[1]),
  },
  { rule: 'transition-all', pattern: /(?<![\w-])transition-all\b|\btransition(?:-property)?:\s*all\b/g },
];

const blank = (text) => text.replace(/[^\n]/g, ' ');

/** Comments, theme-color metas and in-page anchors may look like a colour. */
function withoutExemptions(source) {
  return source
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(?<!:)\/\/.*$/gm, blank)
    .replace(/<meta\s+name="theme-color"[^>]*>/g, blank)
    .replace(/href=(["'])#[^"']*\1/g, blank);
}

export function findHits(source) {
  const text = withoutExemptions(source);
  const hits = [];
  for (const { rule, pattern, allow } of RULES) {
    for (const match of text.matchAll(pattern)) {
      if (allow?.(match)) continue;
      hits.push({ line: text.slice(0, match.index).split('\n').length, rule, text: match[0] });
    }
  }
  return hits.sort((a, b) => a.line - b.line);
}

function sourceFiles() {
  return globSync(['index.html', '*/index.html', 'src/**/*.{ts,tsx,css}'], { cwd: ROOT })
    .map((file) => file.split(path.sep).join('/'))
    .filter((file) => !/^(?:src\/styles|dist|node_modules)\//.test(file))
    .sort();
}

function main() {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const pending = new Map();
  for (const list of PENDING) {
    if (!existsSync(path.join(ROOT, list))) continue;
    for (const file of JSON.parse(read(list))) pending.set(file, list);
  }

  let failed = false;
  const stillPending = new Set();
  for (const file of sourceFiles()) {
    const hits = findHits(read(file));
    if (hits.length === 0) continue;
    if (pending.has(file)) {
      stillPending.add(file);
      continue;
    }
    failed = true;
    for (const hit of hits) console.error(`${file}:${hit.line}  ${hit.rule}: ${hit.text}`);
  }
  for (const [file, list] of pending) {
    if (stillPending.has(file)) continue;
    failed = true;
    console.error(`${file}  is clean (or gone): remove it from ${list}`);
  }

  console.log(`check-tokens: ${stillPending.size} file(s) still pending`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
