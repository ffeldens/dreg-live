import type { Metadata } from 'next'
import { AeoForm } from '@/components/aeo/AeoForm'
import { premiumEnabled } from '@/lib/aeo/premium/config'

export const metadata: Metadata = {
  title: 'Avaliação AEO e GEO · Sales Club',
  description: 'Descubra como seu site aparece para mecanismos de resposta e IAs generativas, comparado ao de um concorrente.',
  robots: { index: false, follow: false },
}

export default function AeoGeoPage() {
  return <AeoForm premium={premiumEnabled()} />
}
