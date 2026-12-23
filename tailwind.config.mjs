import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFFFF',
        mist: '#F2F5F7',
        ink: '#2B3034',
        'dialog-blue': '#2C6B91',
        'deep-navy': '#153448',
        rule: '#D8DEE3',
        brand: {
          blue: '#2C6B91',
          navy: '#153448',
          steel: '#2C6B91',
          light: '#E8F1F6',
        },
        body: {
          bg: '#FFFFFF',
          text: '#2B3034',
        },
      },
      fontFamily: {
        heading: ['"Source Serif 4"', 'Georgia', 'serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
        body: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        '2xs': '0 1px 1px 0 rgb(0 0 0 / 0.04)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      borderRadius: {
        xs: '0.125rem',
      },
      spacing: {
        13: '3.25rem',
      },
    },
  },
  plugins: [typography],
};
