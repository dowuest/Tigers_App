/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        tiger: {
          black: '#0a0a0a',
          coal: '#161616',
          card: '#1e1e1e',
          yellow: '#facc15',
          amber: '#f59e0b',
          ice: '#7dd3fc',
        },
      },
      fontFamily: {
        display: ['"Rajdhani"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'pop-in': {
          '0%': { transform: 'scale(0.85)', opacity: '0' },
          '60%': { transform: 'scale(1.05)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        stamp: {
          '0%': { transform: 'scale(2.2) rotate(-8deg)', opacity: '0' },
          '50%': { transform: 'scale(1) rotate(-8deg)', opacity: '1' },
          '100%': { transform: 'scale(1) rotate(-8deg)', opacity: '1' },
        },
      },
      animation: {
        'pop-in': 'pop-in 0.25s ease-out',
        stamp: 'stamp 0.4s cubic-bezier(0.2, 0.8, 0.3, 1.2)',
      },
    },
  },
  plugins: [],
};
