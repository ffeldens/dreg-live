import type { Metadata } from 'next'
import { CompareView } from '@/components/compare/CompareView'

export const metadata: Metadata = {
  title: 'Comparativo · Diagnóstico DREG',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ a?: string; b?: string }>
}

export default async function CompararPage({ searchParams }: Props) {
  const { a, b } = await searchParams
  return <CompareView slugA={a ?? null} slugB={b ?? null} />
}
