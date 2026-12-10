import { after, NextResponse } from 'next/server'
import { isAdmin } from '@/lib/aeo/premium/auth'
import { kick } from '@/lib/aeo/premium/kick'
import { processJob } from '@/lib/aeo/premium/pipeline'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const maxDuration = 60

/** Um lote da fila. Responde 202 na hora e trabalha em background; se sobrar trabalho, reenvia a si mesma. */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  const body = (await req.json().catch(() => ({}))) as { jobId?: string }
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
      if (!r.done && r.status !== 'failed') await kick(id)
      else {
        const next = await store.nextRunnableId()
        if (next) await kick(next)
      }
    } catch (err) {
      console.error('[aeo-premium] process falhou:', err)
      await kick(id) // nunca deixa a cadeia morrer em silencio
    }
  })
  return NextResponse.json({ accepted: true, jobId: id }, { status: 202 })
}
