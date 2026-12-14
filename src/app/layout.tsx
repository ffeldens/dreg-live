import type { Metadata, Viewport } from 'next'
import { Heebo } from 'next/font/google'
import { getBrand } from '@/lib/aeo/brand'
import './globals.css'

const heebo = Heebo({
  subsets: ['latin'],
  variable: '--font-heebo',
  display: 'swap',
})

// Marca padrao (Sales Club) = metadados historicos do app DREG. BRAND=vejaia (projeto novo) troca so titulo, icones e cor.
const brand = getBrand()
const vejaia = brand.id !== 'salesclub'

export const metadata: Metadata = {
  title: brand.appTitle,
  description:
    'Responda 10 perguntas e descubra em segundos qual etapa do método DREG é o gargalo da sua operação comercial.',
  robots: { index: false, follow: false },
  ...(vejaia && brand.assets
    ? {
        description: 'Veja se a sua empresa aparece quando um comprador pergunta a uma IA, o que as IAs dizem sobre ela e o que fazer para aparecer.',
        icons: { icon: brand.assets.faviconSvg, apple: brand.assets.icon180 },
      }
    : {}),
}

export const viewport: Viewport = {
  themeColor: brand.palette.ink,
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={heebo.variable} {...(vejaia ? { 'data-brand': brand.id } : {})}>
      {vejaia && brand.fontsHref && (
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link rel="stylesheet" href={brand.fontsHref} />
        </head>
      )}
      <body>{children}</body>
    </html>
  )
}
