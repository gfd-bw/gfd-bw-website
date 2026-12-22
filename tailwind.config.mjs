import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: '#4685AE',
          navy: '#1E3A5F',
          steel: '#4A7C9E',
          light: '#EAF2F8',
        },
        body: {
          bg: '#F9F9F9',
          text: '#585756',
        },
      },
      fontFamily: {
        heading: ['Montserrat', 'sans-serif'],
        body: ['Roboto', 'sans-serif'],
      },
      boxShadow: {
        '2xs': '0 1px 1px 0 rgb(0 0 0 / 0.04)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      borderRadius: {
        xs: '0.125rem',
      },
      scale: {
        103: '1.03',
      },
      spacing: {
        13: '3.25rem',
      },
    },
  },
  plugins: [typography],
};
