import type { Metadata } from 'next'
import { getBrand } from '@/lib/aeo/brand'
import { AeoAdminDashboard } from '@/components/aeo/AeoAdminDashboard'

export const metadata: Metadata = {
  title: `Operação AEO/GEO · ${getBrand().name}`,
  robots: { index: false, follow: false, nocache: true },
}

export default function AeoAdminPage() {
  return <AeoAdminDashboard />
}
