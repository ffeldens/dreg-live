import { after, NextResponse } from 'next/server'
import { isAdmin } from '@/lib/aeo/premium/auth'
import { kick } from '@/lib/aeo/premium/kick'
import { processJob } from '@/lib/aeo/premium/pipeline'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_CHAIN_FAILURES = 4

/** Um lote da fila. Responde 202 na hora e trabalha em background; se sobrar trabalho, reenvia a si mesma. */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  const body = (await req.json().catch(() => ({}))) as { jobId?: string; failures?: number }
  const failures = Number.isInteger(body.failures) ? Math.max(0, body.failures!) : 0
  const store = getStore()
  const id = body.jobId || (await store.nextRunnableId())
  if (!id) return NextResponse.json({ idle: true })

  if (new URL(req.url).searchParams.get('wait') === '1') {
    return NextResponse.json(await processJob(id))
  }
  after(async () => {
    try {
      const r = await processJob(id)
      if (r.idle) return
      const target = !r.done && r.status !== 'failed' ? id : await store.nextRunnableId()
      if (target && !(await kick(target))) {
        console.error(`[aeo-premium] re-kick do job ${target} falhou; o cron de 5 min religa.`)
      }
    } catch (err) {
      console.error('[aeo-premium] process falhou:', err)
      // Excecao (ex.: Supabase fora do ar): backoff exponencial e no maximo 4 tentativas seguidas; depois disso
      // quem religa e o cron diario / o status da pagina de obrigado / o admin, nao uma cadeia infinita.
      if (failures + 1 >= MAX_CHAIN_FAILURES) {
        console.error(`[aeo-premium] cadeia interrompida apos ${failures + 1} falhas seguidas (job ${id}).`)
        return
      }
      await new Promise((r) => setTimeout(r, 2000 * 2 ** failures))
      await kick(id, failures + 1)
    }
  })
  return NextResponse.json({ accepted: true, jobId: id }, { status: 202 })
}
