/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        preloader: '#17582d',
        canvas: '#FFFFFF',
        surface: '#FFFFFF',
        brand: {
          DEFAULT: '#16542B',
          deep: '#1B4332',
          hover: '#0F3D1F',
          soft: '#EDF4EF',
        },
        torch: '#F97316',
        gold: {
          DEFAULT: '#E5A00D',
          sun: '#F59E0B',
          soft: '#FEF7E6',
          ink: '#7A5200',
        },
        ink: {
          primary: '#141F18',
          slate: '#1E293B',
          secondary: '#4E5D53',
        },
        hairline: '#E4E7E1',
      },
    },
  },
  plugins: [],
};
