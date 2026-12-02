import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#120f17',
        surface: '#1d1824',
        raised: '#28212f',
        line: '#3a3142',
        muted: '#a89eb3',
        accent: { DEFAULT: '#ec4899', soft: '#ec489926' },
      },
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
    },
  },
  plugins: [],
} satisfies Config;
