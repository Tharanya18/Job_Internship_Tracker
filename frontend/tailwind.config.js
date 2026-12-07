/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Helvetica', 'Arial', 'sans-serif'],
      },
      colors: {
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-container-low': '#f3f3f4',
        'surface-container': '#eeeeef',
        'surface-container-high': '#e8e8e9',
        background: '#f9f9fa',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        subtle: 'rgb(var(--color-subtle) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        'on-primary': '#ffffff',
        'on-error': '#ffffff',
        error: '#ba1a1a',
        'error-container': '#ffdad6',
        'tertiary-fixed': '#ffdbcc',
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
        status: {
          saved: '#71717a',
          applied: '#2563eb',
          assessment: '#7c3aed',
          interview: '#d97706',
          offer: '#059669',
          rejected: '#e11d48',
          withdrawn: '#a1a1aa',
        },
      },
      borderRadius: {
        control: '0.625rem',
        card: '1rem',
        modal: '1.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgb(24 24 27 / 0.05), 0 1px 1px rgb(24 24 27 / 0.04)',
        overlay: '0 20px 40px -12px rgb(24 24 27 / 0.18), 0 8px 16px -8px rgb(24 24 27 / 0.12)',
      },
      fontSize: {
        display: ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.03em', fontWeight: '700' }],
        title: ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.02em', fontWeight: '600' }],
      },
      keyframes: {
        'toast-in': {
          '0%': { opacity: '0', transform: 'translateY(8px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        'toast-in': 'toast-in 150ms ease-out',
      },
    },
  },
  plugins: [],
}
