import preset from './tailwind.preset.js';

const color = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  // `phone:` is for a layout that has to stay as it is on paper: a print of a
  // narrow window must not get the narrow layout.
  plugins: [({ addVariant }) => addVariant('phone', '@media screen and (max-width: 639px)')],
  content: ['./admin/index.html', './src/{admin,shared,demo}/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Bodoni Moda"', 'Georgia', 'serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        caption: ['0.75rem', { lineHeight: '1rem' }],
        small: ['0.875rem', { lineHeight: '1.25rem' }],
        body: ['1rem', { lineHeight: '1.5rem' }],
        title: ['1.125rem', { lineHeight: '1.5rem', fontWeight: '600' }],
        heading: ['1.375rem', { lineHeight: '1.75rem', fontWeight: '600' }],
        display: ['1.75rem', { lineHeight: '2.125rem', fontWeight: '600' }],
        // The printed quote.
        document: '0.9375rem',
      },
      // The sheet of a printed quote: white in both themes.
      colors: { paper: color('paper') },
    },
  },
};
