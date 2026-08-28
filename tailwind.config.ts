import type { Config } from 'tailwindcss'

/**
 * Tokens derivados da identidade visual do salesclub.com.br (mesma paleta
 * do novosite). Dark-first, vermelho da marca. App standalone — sem
 * dependencia do repo do site institucional.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#AF0002', // Vermelho Escuro — CTA, headings em destaque
          vivid: '#FA0100', // Vermelho Vivo — hover/realce
          hover: '#BF2C2D',
          wine: '#350001',
        },
        ink: {
          DEFAULT: '#0C0C0C',
          card: '#121316',
          line: '#1F2124',
        },
        mute: '#54595F',
        paper: {
          DEFAULT: '#FAFAFA',
          pure: '#FFFFFF',
          cool: '#F8F9FC',
        },
        teal: '#6AD1D2',
      },
      fontFamily: {
        sans: ['var(--font-heebo)', 'system-ui', 'sans-serif'],
        display: ['var(--font-heebo)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        cta: '12px',
        card: '12px',
      },
      boxShadow: {
        card: '0 8px 30px rgba(0, 0, 0, 0.35)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pop': {
          '0%': { transform: 'scale(1)' },
          '30%': { transform: 'scale(1.15)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.4s ease-out both',
        'pop': 'pop 0.35s ease-out',
      },
    },
  },
  plugins: [],
}

export default config
