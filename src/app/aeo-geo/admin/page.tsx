import type { Metadata } from 'next'
import { AeoAdminDashboard } from '@/components/aeo/AeoAdminDashboard'

export const metadata: Metadata = {
  title: 'Operação AEO/GEO · Sales Club',
  robots: { index: false, follow: false, nocache: true },
}

export default function AeoAdminPage() {
  return <AeoAdminDashboard />
}
