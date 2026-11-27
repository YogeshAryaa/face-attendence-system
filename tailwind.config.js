/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff9f5',
          100: '#d8f1e8',
          500: '#71BC78',
          600: '#01796F',
          700: '#01665e',
          900: '#064e49',
        },
      },
    },
  },
  plugins: [],
};
