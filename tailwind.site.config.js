import preset from './tailwind.preset.js';

const color = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    './index.html',
    './{locatie,workshops,privacy}/index.html',
    './src/{home,locatie,workshops,privacy,shared,demo}/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Bodoni Moda"', 'Georgia', 'serif'],
        body: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: { white: color('white'), black: color('black') },
      fontSize: {
        label: ['var(--text-label)', { lineHeight: 'var(--leading-label)', letterSpacing: 'var(--tracking-label)' }],
        'label-lg': ['var(--text-label-lg)', { lineHeight: 'var(--leading-label)', letterSpacing: 'var(--tracking-label-lg)' }],
        brand: 'var(--text-brand)',
      },
      lineHeight: {
        copy: 'var(--leading-copy)',
        'copy-lg': 'var(--leading-copy-lg)',
      },
      letterSpacing: {
        title: 'var(--tracking-title)',
        snug: 'var(--tracking-snug)',
      },
      boxShadow: { tile: 'var(--shadow-tile)' },
    },
  },
};
