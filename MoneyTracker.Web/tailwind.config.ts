import type { Config } from 'tailwindcss'

// Tokens copied from design/moneytracker-ui/tailwind.config.js (only content globs and the font variable differ).
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: { sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'] },
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)', card: 'rgb(var(--card) / <alpha-value>)', soft: 'rgb(var(--soft) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)', mute: 'rgb(var(--mute) / <alpha-value>)', line: 'rgb(var(--line) / <alpha-value>)',
        brand: 'rgb(var(--brand) / <alpha-value>)', brand2: 'rgb(var(--brand2) / <alpha-value>)', lime: 'rgb(var(--lime) / <alpha-value>)',
        pos: 'rgb(var(--pos) / <alpha-value>)', neg: 'rgb(var(--neg) / <alpha-value>)', warn: 'rgb(var(--warn) / <alpha-value>)',
      },
      borderRadius: { '4xl': '28px' },
      boxShadow: {
        card: '0 1px 2px rgb(0 0 0 / .04), 0 8px 24px -12px rgb(0 0 0 / .12)',
        pop: '0 24px 64px -16px rgb(0 0 0 / .35)',
      },
    },
  },
  plugins: [],
}

export default config
