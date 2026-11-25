/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        ink: { 950: '#070a16', 900: '#0b1020', 850: '#0f1530', 800: '#131a38', 700: '#1a2347', 600: '#232e5c' },
        brand: { 300: '#c4b5fd', 400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed', 700: '#6d28d9' },
      },
      boxShadow: { glow: '0 0 0 1px rgba(139,92,246,.35), 0 8px 30px -8px rgba(124,58,237,.45)' },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { from: { opacity: 0, transform: 'scale(.97)' }, to: { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-up': 'fadeUp .25s ease-out both', pop: 'pop .18s ease-out both' },
    },
  },
  plugins: [],
}
