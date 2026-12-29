/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: {
          DEFAULT: '#FAF8F5',
          dark: '#0B1120',
        },
        beige: {
          DEFAULT: '#F2ECE4',
          soft: '#F6F2EC',
        },
        warm: {
          border: '#E7E2DA',
          muted: '#9C9488',
        },
        navy: {
          DEFAULT: '#0F172A',
          soft: '#1E293B',
          deep: '#0B1120',
          card: '#111827',
        },
        pilot: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          300: '#93C5FD',
          400: '#60A5FA',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(15, 23, 42, 0.05), 0 1px 3px -1px rgba(15, 23, 42, 0.04)',
        card: '0 4px 20px -4px rgba(15, 23, 42, 0.06), 0 1px 4px -1px rgba(15, 23, 42, 0.03)',
      },
    },
  },
  plugins: [],
};
