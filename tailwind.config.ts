import type { Config } from 'tailwindcss'

/**
 * Tokens derivados da identidade visual do salesclub.com.br (mesma paleta
 * do novosite). Dark-first, vermelho da marca. App standalone — sem
 * dependencia do repo do site institucional.
 *
 * Cada cor le uma variavel CSS (src/app/globals.css): o padrao e o Sales Club, identico ao historico;
 * html[data-brand="vejaia"] (BRAND=vejaia) troca para a paleta da Veja-IA sem mudar nenhuma classe.
 */
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`

const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: v('brand'), // Vermelho Escuro — CTA, headings em destaque
          vivid: v('vivid'), // Vermelho Vivo — hover/realce
          hover: v('hover'),
          wine: v('wine'),
        },
        ink: {
          DEFAULT: v('ink'),
          card: v('card'),
          line: v('line'),
        },
        mute: v('mute'),
        paper: {
          DEFAULT: v('paper'),
          pure: v('pure'),
          cool: v('cool'),
        },
        teal: v('teal'),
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
