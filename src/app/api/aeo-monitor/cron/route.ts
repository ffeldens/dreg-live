import { NextResponse } from 'next/server'
import { isCron } from '@/lib/aeo/premium/auth'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { runDueSubscriptions } from '@/lib/aeo/monitor/cron'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'

/** Diario (vercel.json). Autenticado por CRON_SECRET, igual ao cron de resgate. Sem AEO_MONITOR_ENABLED nao faz nada. */
export async function GET(req: Request) {
  if (!isCron(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  if (!monitorEnabled()) return NextResponse.json({ disabled: true })
  try {
    return NextResponse.json(await runDueSubscriptions())
  } catch (err) {
    console.error('[aeo-monitor] cron falhou:', err)
    return NextResponse.json({ error: 'erro interno' }, { status: 500 })
  }
}
