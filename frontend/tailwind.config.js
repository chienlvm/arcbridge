/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          dark: '#1D4ED8',
          light: '#3B82F6',
        },
        background: {
          DEFAULT: '#0A0B10',
          panel: 'rgba(255, 255, 255, 0.05)',
        }
      },
      backgroundImage: {
        'arc-gradient': 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)',
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
