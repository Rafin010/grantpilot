/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F3EE',
        ink: {
          DEFAULT: '#1C2422',
          muted: '#51605C',
          subtle: '#687672',
        },
        teal: {
          brand: '#0F5C54',
          hover: '#0B4740',
          tint: '#E7F1EF',
          border: 'rgba(15, 92, 84, 0.16)',
        },
        status: {
          ok: '#1B6B45',
          'ok-bg': '#E6F3EC',
          warn: '#8F5808',
          'warn-bg': '#FBF1DE',
          danger: '#A62E2A',
          'danger-bg': '#FCEAE9',
          info: '#1D5B79',
          'info-bg': '#E6F0F5',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Hind Siliguri"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 1px 2px rgba(28, 36, 34, 0.04), 0 4px 16px rgba(28, 36, 34, 0.04)',
        'glass-sm': '0 1px 2px rgba(28, 36, 34, 0.05)',
      },
      borderRadius: {
        card: '14px',
        panel: '18px',
        btn: '10px',
      },
    },
  },
  plugins: [],
};
