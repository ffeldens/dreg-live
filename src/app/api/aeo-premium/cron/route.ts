import { after, NextResponse } from 'next/server'
import { isCron } from '@/lib/aeo/premium/auth'
import { cronDisabled } from '@/lib/aeo/premium/config'
import { kick } from '@/lib/aeo/premium/kick'
import { processJob } from '@/lib/aeo/premium/pipeline'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * Rede de seguranca (cron da Vercel, a cada 5 min): religa jobs parados (lock expirado) que a cadeia perdeu.
 * Exige CRON_SECRET na Vercel: sem a env o cron nao manda Authorization e toda chamada cai em 401.
 * Se o kick falhar, processa um lote aqui mesmo (nao depende de a rota /process estar alcancavel).
 */
export async function GET(req: Request) {
  if (!isCron(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  if (cronDisabled()) return NextResponse.json({ disabled: true })
  const id = await getStore().nextRunnableId()
  if (!id) return NextResponse.json({ idle: true })
  const ok = await kick(id)
  if (!ok) {
    after(async () => {
      try {
        const r = await processJob(id)
        if (!r.idle && !r.done && r.status !== 'failed') await kick(id)
      } catch (err) {
        console.error('[aeo-premium] cron: lote direto falhou:', err)
      }
    })
  }
  return NextResponse.json({ kicked: id, ok, direct: !ok })
}
