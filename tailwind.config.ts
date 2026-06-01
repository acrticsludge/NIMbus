import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        nvidia: {
          green: '#76B900',
          'green-dim': '#4A7A00',
        },
        surface: {
          DEFAULT: '#141416',
          hover: '#1C1C1F',
          border: '#242428',
        },
      },
    },
  },
  plugins: [],
};
export default config;
