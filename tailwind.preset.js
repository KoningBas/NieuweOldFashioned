// The shared half of both Tailwind builds. Values live in src/styles/tokens.css;
// this file only gives them class names.
const color = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: [],
  theme: {
    extend: {
      colors: {
        surface: color('surface'),
        'surface-elevated': color('surface-elevated'),
        'surface-raised': color('surface-raised'),
        'surface-warm': color('surface-warm'),
        ink: color('ink'),
        prose: color('prose'),
        muted: color('muted'),
        gold: color('gold'),
        'gold-light': color('gold-light'),
        'gold-dark': color('gold-dark'),
        'gold-shine': color('gold-shine'),
        'on-gold': color('on-gold'),
        line: color('line'),
        field: color('field'),
        ok: color('ok'),
        danger: color('danger'),
        info: color('info'),
      },
      borderRadius: {
        control: 'var(--radius-control)',
        field: 'var(--radius-field)',
        card: 'var(--radius-card)',
      },
      boxShadow: {
        glow: 'var(--shadow-glow)',
        photo: 'var(--shadow-photo)',
        panel: 'var(--shadow-panel)',
        pop: 'var(--shadow-pop)',
        selected: 'var(--shadow-selected)',
      },
      transitionDuration: {
        fast: 'var(--duration-fast)',
        base: 'var(--duration-base)',
        slow: 'var(--duration-slow)',
      },
      transitionTimingFunction: {
        out: 'var(--ease-out)',
      },
    },
  },
};
