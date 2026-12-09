/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--paper) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        primary: 'rgb(var(--primary) / <alpha-value>)',
        ptext: 'rgb(var(--ptext) / <alpha-value>)',
        hl: 'rgb(var(--hl) / <alpha-value>)',
        accent: { DEFAULT: 'rgb(var(--accent) / <alpha-value>)', dark: 'rgb(var(--accent) / <alpha-value>)' },
        ok: 'rgb(var(--ok) / <alpha-value>)',
        bad: 'rgb(var(--bad) / <alpha-value>)',
        warn: 'rgb(var(--warn) / <alpha-value>)',
      },
      borderWidth: { DEFAULT: '1px', 2: '1px', 4: '2px' },
      fontWeight: { bold: '600', extrabold: '600', black: '700' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['"Bricolage Grotesque"', 'Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgba(31,41,55,.04), 0 8px 24px -10px rgba(31,41,55,.10)', sticker: 'var(--shadow)', 'sticker-sm': 'var(--shadow)' },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { transform: 'scale(.85)' }, '60%': { transform: 'scale(1.08)' }, '100%': { transform: 'scale(1)' } },
        shimmer: { '0%': { backgroundPosition: '100% 0' }, '100%': { backgroundPosition: '0 0' } },
        slideIn: { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'none' } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
      },
      animation: {
        'fade-up': 'fadeUp .4s cubic-bezier(.2,.7,.2,1) both',
        pop: 'pop .35s ease-out both',
        shimmer: 'shimmer 1.4s ease infinite',
        'slide-in': 'slideIn .3s cubic-bezier(.2,.7,.2,1) both',
        fade: 'fade .2s ease both',
      },
    },
  },
  plugins: [],
};
