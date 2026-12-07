/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7f3',
          100: '#d5ece2',
          200: '#a9d8c4',
          500: '#13865f',
          600: '#0e6f4e',
          700: '#0b5a40',
          800: '#094732',
        },
        accent: {
          100: '#fff1d6',
          500: '#f2a516',
          600: '#d98c06',
        },
        ink: '#17212b',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
