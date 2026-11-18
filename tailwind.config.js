/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        navy: '#0F2A6B',
        brand: '#1565D8',
        mist: '#EEF3FF',
        ink: '#1E293B',
      },
    },
  },
  plugins: [],
};
