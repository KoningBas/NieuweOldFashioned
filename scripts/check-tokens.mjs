// Reports colours, sizes and motion that bypass the design tokens
// (src/styles/tokens.css + tailwind.preset.js). Run with: npm run check:tokens

import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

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
  const files = sourceFiles();
  let count = 0;
  for (const file of files) {
    for (const hit of findHits(readFileSync(path.join(ROOT, file), 'utf8'))) {
      count += 1;
      console.error(`${file}:${hit.line}  ${hit.rule}: ${hit.text}`);
    }
  }
  console.log(`check-tokens: ${files.length} files, ${count} hit(s)`);
  if (count > 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
