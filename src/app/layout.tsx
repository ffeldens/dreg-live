import type { Metadata, Viewport } from 'next'
import { Heebo } from 'next/font/google'
import './globals.css'

const heebo = Heebo({
  subsets: ['latin'],
  variable: '--font-heebo',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Diagnóstico Comercial DREG · Sales Club',
  description:
    'Responda 10 perguntas e descubra em segundos qual etapa do método DREG é o gargalo da sua operação comercial.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0C0C0C',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={heebo.variable}>
      <body>{children}</body>
    </html>
  )
}
