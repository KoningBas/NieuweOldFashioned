import preset from './tailwind.preset.js';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  content: [
    './index.html',
    './{locatie,workshops,privacy}/index.html',
    './src/{home,locatie,workshops,privacy,shared}/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      // ---- LEGACY ALIASES: old names for gold and gold-dark. T2 deletes these.
      colors: {
        primary: 'rgb(var(--c-gold) / <alpha-value>)',
        'primary-dark': 'rgb(var(--c-gold-dark) / <alpha-value>)',
      },
      // ---- END LEGACY ALIASES
      fontFamily: {
        heading: ['"Bodoni Moda"', 'Georgia', 'serif'],
        body: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
    },
  },
};
