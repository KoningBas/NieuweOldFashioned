import { readFileSync } from 'node:fs';
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// TO BE REMOVED: { file: [rules] } for screens a later task rewrites. Split per
// track so the site and app tasks do not edit the same file. Take a file off
// the list when it is rebuilt; T2 deletes both lists.
const pending = ['site', 'app'].flatMap((track) => {
  const list = JSON.parse(readFileSync(new URL(`./scripts/eslint-pending.${track}.json`, import.meta.url), 'utf8'));
  return Object.entries(list).map(([file, rules]) => ({
    files: [file],
    rules: Object.fromEntries(rules.map((rule) => [rule, 'off'])),
  }));
});

export default tseslint.config(
  {
    ignores: [
      'dist/',
      'node_modules/',
      'docs/',
      'temporary screenshots/',
      // One-off screenshot and import scripts, not part of the product.
      '_crop.mjs',
      'admin-shot.mjs',
      'shot-admin.mjs',
      'screenshot.mjs',
      'screenshot-section.mjs',
      'scripts/extract.mjs',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    ...jsxA11y.flatConfigs.recommended,
    languageOptions: { ...jsxA11y.flatConfigs.recommended.languageOptions, globals: globals.browser },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    // The rest of the plugin's preset checks React Compiler rules, and this
    // project does not use the compiler.
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }] },
  },
  { files: ['*.{js,mjs,ts}', 'scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
  ...pending,
);
