import type { Metadata } from 'next'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { AdminLogin } from '@/components/admin/AdminLogin'
import { BenchmarkView } from '@/components/benchmark/BenchmarkView'

export const metadata: Metadata = {
  title: 'Benchmark · Diagnóstico DREG',
  robots: { index: false, follow: false },
}

export default async function BenchmarkPage() {
  const authenticated = await isAdminAuthenticated()
  return authenticated ? <BenchmarkView /> : <AdminLogin />
}
