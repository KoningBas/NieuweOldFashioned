// Reports colours, sizes and motion that bypass the design tokens
// (src/styles/tokens.css + tailwind.preset.js). Run with: npm run check:tokens

import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Where the values are defined. */
const TOKENS = 'src/styles/tokens.css';

const COLOUR_UTILITY =
  '(?:text|bg|border(?:-[trblxyse])?|ring|ring-offset|outline|divide|fill|stroke|accent|caret|decoration|placeholder|from|via|to|shadow)';
const VALUE_UTILITY =
  '(?:text|bg|border(?:-[trblxyse])?|ring|ring-offset|outline|outline-offset|divide|fill|stroke|accent|caret|decoration|placeholder|from|via|to' +
  '|shadow|drop-shadow|rounded(?:-[trblse]{1,2})?|(?:scroll-)?[pm][trblxyse]?|gap(?:-[xy])?|space-[xy]|duration|delay|ease|leading|tracking)';
const PALETTE =
  '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)';

/** A sum is no fixed value, such as the stagger per menu row. */
const SUM = /calc\((?:[^()]|\([^()]*\))*\)/g;

const isStylesheet = (file) => file.endsWith('.css');
const isApp = (file) => /^(?:src\/)?admin\//.test(file);

// `only` limits a rule to the files where it means something.
const RULES = [
  { rule: 'hex colour', pattern: /(?<![&\w])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/gi },
  // rgb(var(--c-gold) / 0.4) is how CSS uses a token, so that form is fine.
  { rule: 'colour function', pattern: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!\s*var\(--c-)/gi },
  { rule: 'default palette class', pattern: new RegExp(`(?<![\\w-])${COLOUR_UTILITY}-${PALETTE}-\\d{2,3}\\b`, 'g') },
  {
    // The site has tokens for pure white and black; in the app `ink` and
    // `paper` do that work, because its light theme turns them around.
    rule: 'white or black in the app',
    pattern: new RegExp(`(?<![\\w-])${COLOUR_UTILITY}-(?:white|black)\\b`, 'g'),
    only: isApp,
  },
  {
    rule: 'arbitrary value',
    pattern: new RegExp(`(?<![\\w-])-?${VALUE_UTILITY}-\\[([^\\]\\s]+)\\]`, 'g'),
    // A lone token, or a sum with a safe area, cannot be written any other way.
    allow: (match) => /^var\(--[\w-]+\)$/.test(match[1]) || /(?:calc|env)\(/.test(match[1]),
  },
  { rule: 'transition-all', pattern: /(?<![\w-])transition-all\b|\btransition(?:-property)?:\s*all\b/g },
  {
    // Paddings and positions are left out: in a stylesheet nearly all of them
    // place one single element.
    rule: 'loose size',
    pattern: /(?<![\w-])(?:font-size|letter-spacing|line-height|border-radius)\s*:\s*([^;}]+?)(?=\s*[;}])/g,
    // A percentage sets the root size; 1 or 2px rounds off a line, not a corner.
    allow: (match) => !/\d/.test(match[1].replace(/var\([^)]*\)|theme\([^)]*\)/g, '')) || /^(?:0|1|[12]px|\d+%)$/.test(match[1]),
    only: isStylesheet,
  },
  {
    rule: 'loose duration',
    pattern: /(?<![\w.-])(?!0m?s)(?:\d+|\d*\.\d+)m?s\b/g,
    only: isStylesheet,
  },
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

/** `file` is the path from the root; it decides which rules apply. */
export function findHits(source, file = '') {
  const text = isStylesheet(file) ? withoutExemptions(source).replace(SUM, blank) : withoutExemptions(source);
  const hits = [];
  for (const { rule, pattern, allow, only } of RULES) {
    if (only && !only(file)) continue;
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
    .filter((file) => !/^(?:dist|node_modules)\//.test(file) && file !== TOKENS)
    .sort();
}

function main() {
  const files = sourceFiles();
  let count = 0;
  for (const file of files) {
    for (const hit of findHits(readFileSync(path.join(ROOT, file), 'utf8'), file)) {
      count += 1;
      console.error(`${file}:${hit.line}  ${hit.rule}: ${hit.text}`);
    }
  }
  console.log(`check-tokens: ${files.length} files, ${count} hit(s)`);
  if (count > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
