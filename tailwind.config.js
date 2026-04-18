/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#080808',
        surface: '#101010',
        'surface-2': '#141414',
        'surface-3': '#1a1a1a',
        border: '#262626',
        'border-strong': '#343434',
        accent: {
          DEFAULT: '#d7ae45',
          dim: '#b79138',
          deep: '#8f702a',
        },
        gold: {
          DEFAULT: '#f2c96c',
          dim: '#d5ac50',
        },
        danger: '#ef4444',
      },
      fontFamily: {
        sans: ['Sora', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'glow-accent': '0 0 0 1px rgba(215,174,69,0.35), 0 0 24px -4px rgba(215,174,69,0.35)',
        'glow-gold': '0 0 0 1px rgba(242,201,108,0.35), 0 0 24px -4px rgba(242,201,108,0.35)',
        card: '0 1px 0 rgba(255,255,255,0.03) inset, 0 1px 2px rgba(0,0,0,0.4)',
      },
      animation: {
        'pulse-soft': 'pulse 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
}
