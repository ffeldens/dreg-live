import { after, NextResponse } from 'next/server'
import { kick } from '@/lib/aeo/premium/kick'
import { reportUrl } from '@/lib/aeo/premium/config'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Status publico para a pagina de obrigado. O jobId (UUID v4) e a capability: so devolve
 * status/progresso; o link do relatorio so aparece quando done (e ja e o que o cliente recebe por e-mail).
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('job') ?? ''
  const miss = NextResponse.json({ error: 'não encontrado' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  if (!UUID.test(id)) return miss
  const job = await getStore().get(id)
  if (!job) return miss
  // Auto-resgate (o cron do plano Hobby e diario): job parado ha mais de 90s, sem lock ativo, e religado
  // por quem esta olhando. O claim e atomico, entao polls simultaneos nao duplicam o trabalho.
  if (job.status === 'paid' || job.status === 'processing') {
    const idle = Date.now() - new Date(job.updated_at).getTime() > 90_000
    const unlocked = !job.locked_until || new Date(job.locked_until).getTime() < Date.now()
    if (idle && unlocked) after(async () => void (await kick(job.id)))
  }
  const body: Record<string, unknown> = {
    status: job.status,
    progressDone: job.progress_done,
    progressTotal: job.progress_total,
    label: job.progress_label,
  }
  if (job.status === 'done') body.reportUrl = reportUrl(job.report_token)
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } })
}
