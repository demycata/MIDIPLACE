/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0d0d0d',
        surface: '#1a1a1a',
        'surface-2': '#222222',
        'surface-3': '#2a2a2a',
        border: '#333333',
        'border-strong': '#444444',
        accent: {
          DEFAULT: '#d4a574',
          dim: '#b8905f',
          deep: '#9d7a4a',
        },
        gold: {
          DEFAULT: '#d4a574',
          dim: '#b8905f',
          bright: '#e8c79a',
        },
        danger: '#ef4444',
        text: {
          primary: '#f5f5f5',
          secondary: '#a0a0a0',
          muted: '#666666',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'glow-accent': '0 0 0 1px rgba(212,165,116,0.3), 0 0 20px -4px rgba(212,165,116,0.25)',
        'glow-gold': '0 0 0 1px rgba(212,165,116,0.35), 0 0 24px -4px rgba(212,165,116,0.3)',
        card: '0 2px 8px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03) inset',
        'card-hover': '0 4px 16px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.05) inset',
      },
      animation: {
        'pulse-soft': 'pulse 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'wave': 'wave 1.5s ease-in-out infinite',
      },
      keyframes: {
        wave: {
          '0%, 100%': { transform: 'scaleY(0.5)' },
          '50%': { transform: 'scaleY(1)' },
        },
      },
    },
  },
  plugins: [],
}
