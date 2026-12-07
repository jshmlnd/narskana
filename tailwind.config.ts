import type { Config } from 'tailwindcss';

// The Highlighted Reviewer: photocopy paper, toner ink, three highlighter inks with fixed jobs.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f1f0ec', // photocopy paper
        surface: '#ffffff', // a handout sheet
        raised: '#e9e7e1', // pressed / hover on paper
        line: '#c9c7c0', // hairline rule
        muted: '#5f5e5a', // pencil grey, 5.6:1 on paper
        ink: '#1c1b1f', // toner
        accent: { DEFAULT: '#ec4899', soft: '#ec48992e' }, // pink highlighter: what she's working on
        hl: { yellow: '#fde047', green: '#4ade80' }, // yellow = AI guess unchecked, green = confirmed/correct
        pen: '#b91c1c', // red pen: wrong
      },
      fontFamily: {
        sans: ['"Atkinson Hyperlegible"', 'system-ui', 'sans-serif'],
        mark: ['"Courier Prime"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { sheet: '4px' },
      boxShadow: { sheet: '0 1px 2px rgba(28, 27, 31, 0.08), 0 4px 12px -6px rgba(28, 27, 31, 0.12)' },
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
    },
  },
  plugins: [],
} satisfies Config;
