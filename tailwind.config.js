/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0a0b0a',
        surface: '#111311',
        'surface-2': '#161916',
        'surface-3': '#1c201c',
        border: '#242824',
        'border-strong': '#2f342f',
        accent: {
          DEFAULT: '#22c55e',
          dim: '#16a34a',
          deep: '#15803d',
        },
        gold: {
          DEFAULT: '#eab308',
          dim: '#ca8a04',
        },
        danger: '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'glow-accent': '0 0 0 1px rgba(34,197,94,0.35), 0 0 24px -4px rgba(34,197,94,0.35)',
        'glow-gold': '0 0 0 1px rgba(234,179,8,0.35), 0 0 24px -4px rgba(234,179,8,0.35)',
        card: '0 1px 0 rgba(255,255,255,0.03) inset, 0 1px 2px rgba(0,0,0,0.4)',
      },
      animation: {
        'pulse-soft': 'pulse 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
