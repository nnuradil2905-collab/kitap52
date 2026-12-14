/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#050f26', 900: '#071533', 800: '#0b1f4d', 700: '#12306f', 600: '#1a4396' },
        sky2: { 400: '#4cc9f0', 500: '#22b4e6' },
        emerald2: { 400: '#2ee6a6', 500: '#10b981', 600: '#059669' },
        gold: { 300: '#ffe08a', 400: '#f5c542', 500: '#e0a91b' },
      },
      fontFamily: {
        display: ['"Montserrat Alternates"', 'Montserrat', 'system-ui', 'sans-serif'],
        sans: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['"PT Serif"', 'Georgia', 'serif'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(76,201,240,.35)',
        gold: '0 0 30px rgba(245,197,66,.45)',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-12px)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      animation: { float: 'float 6s ease-in-out infinite', shimmer: 'shimmer 3s linear infinite' },
    },
  },
  plugins: [],
}
