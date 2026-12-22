import { describe, expect, it } from 'vitest';
import { findHits } from './check-tokens.mjs';

const found = (source, file) => findHits(source, file).map((hit) => hit.text);

describe('findHits', () => {
  it.each([
    ['color: #C8922A;', '#C8922A'],
    ['<path fill="#fff" />', '#fff'],
    ['background: rgba(13,13,13,0.88)', 'rgba('],
    ['background: rgb(0 0 0 / 0.5)', 'rgb('],
    ['color: hsl(36 60% 50%)', 'hsl('],
    ['className="text-[13px]"', 'text-[13px]'],
    ['className="md:bg-[var(--x,red)]"', 'bg-[var(--x,red)]'],
    ['className="shadow-[0_2px_4px_black]"', 'shadow-[0_2px_4px_black]'],
    ['className="rounded-t-[7px]"', 'rounded-t-[7px]'],
    ['className="px-[18px]"', 'px-[18px]'],
    ['className="-mt-[3px]"', '-mt-[3px]'],
    ['className="gap-x-[5px]"', 'gap-x-[5px]'],
    ['className="duration-[340ms]"', 'duration-[340ms]'],
    ['className="ease-[cubic-bezier(0,0,1,1)]"', 'ease-[cubic-bezier(0,0,1,1)]'],
    ['className="md:leading-[1.7]"', 'leading-[1.7]'],
    ['className="tracking-[-0.02em]"', 'tracking-[-0.02em]'],
    ['className="hover:text-red-300/90"', 'text-red-300'],
    ['className="border-t-emerald-500"', 'border-t-emerald-500'],
    ['className="transition-all"', 'transition-all'],
    ['transition: all 0.2s', 'transition: all'],
  ])('reports %s', (source, text) => {
    expect(found(source)).toEqual([text]);
  });

  it.each([
    'className="bg-gold/15 text-ink rounded-card shadow-panel p-4 duration-fast ease-out"',
    'className="grid-cols-[auto_1fr] aspect-[4/5] w-[80%] max-w-[46rem]"',
    'className="pb-[calc(1rem+env(safe-area-inset-bottom))]"',
    'className="pt-[env(safe-area-inset-top)]"',
    'className="rounded-[var(--radius-card)]"',
    'className="transition-[opacity,transform]"',
    'color: rgb(var(--c-gold) / 0.4);',
    '<meta name="theme-color" content="#0D0D0D">',
    '<a href="#faded">x</a>',
    '&#8211; &#160;',
    '// was #8A7A6A',
    '/* rgba(0,0,0,0.5) */',
    '<!-- #1A1410 -->',
  ])('accepts %s', (source) => {
    expect(found(source)).toEqual([]);
  });

  it('keeps line numbers right across comments', () => {
    expect(findHits('/* one\n two */\na\ncolor: #fff;\n')).toEqual([
      { line: 4, rule: 'hex colour', text: '#fff' },
    ]);
  });

  it('does not take a URL for a comment', () => {
    expect(found('url("https://example.com"); color: #fff')).toEqual(['#fff']);
  });

  describe('in a stylesheet', () => {
    it.each([
      ['.a { font-size: 0.9rem; }', 'font-size: 0.9rem'],
      ['.a { letter-spacing: -0.01em }', 'letter-spacing: -0.01em'],
      ['.a { line-height: 1.3; }', 'line-height: 1.3'],
      ['.a { border-radius: 0.625rem; }', 'border-radius: 0.625rem'],
      ['.a { transition: opacity 260ms ease; }', '260ms'],
      ['.a { animation: reveal .6s ease; }', '.6s'],
      ['.a { transition: visibility 0s linear 300ms; }', '300ms'],
      ['.a { text-shadow: 0 1px 2px rgb(0 0 0 / 0.5); }', 'rgb('],
    ])('reports %s', (source, text) => {
      expect(found(source, 'src/styles/site.css')).toEqual([text]);
    });

    it.each([
      '.a { font-size: var(--text-label); line-height: var(--leading-label); }',
      ".a { font-size: theme('fontSize.xl'); }",
      'html { font-size: 120%; }',
      '.a { line-height: 1; letter-spacing: 0; }',
      // Rounds off a line a few pixels thick; no corner anyone sees.
      '.a { border-radius: 2px; }',
      '.a { transition: opacity var(--duration-base) ease, visibility 0s; }',
      // A stagger depends on the row, so it has no fixed duration to name.
      '.a { transition-delay: calc(60ms + var(--i, 0) * 45ms); }',
      // Layout belongs to the one element it places.
      '.a { top: 74px; padding: 12px 18px; width: 22px; }',
    ])('accepts %s', (source) => {
      expect(found(source, 'src/styles/nav.css')).toEqual([]);
    });

    it('leaves such declarations alone in a component', () => {
      expect(found("const wait = '300ms';", 'src/home/App.tsx')).toEqual([]);
    });
  });

  // The site has tokens for pure white and black; the app has `ink` and `paper`.
  it('reports white and black in the app only', () => {
    const source = 'className="bg-black/55 hover:text-white"';
    expect(found(source, 'src/admin/ui/Sheet.tsx')).toEqual(['bg-black', 'text-white']);
    expect(found(source, 'src/shared/components/Nav.tsx')).toEqual([]);
  });
});
