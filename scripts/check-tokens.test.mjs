import { describe, expect, it } from 'vitest';
import { findHits } from './check-tokens.mjs';

const found = (source) => findHits(source).map((hit) => hit.text);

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
});
