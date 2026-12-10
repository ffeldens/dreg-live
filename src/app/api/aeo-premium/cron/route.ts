import { NextResponse } from 'next/server'
import { isCron } from '@/lib/aeo/premium/auth'
import { kick } from '@/lib/aeo/premium/kick'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const maxDuration = 30

/** Rede de seguranca: religa jobs parados (lock expirado) que a cadeia de invocacoes perdeu. */
export async function GET(req: Request) {
  if (!isCron(req)) return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  const id = await getStore().nextRunnableId()
  if (!id) return NextResponse.json({ idle: true })
  return NextResponse.json({ kicked: id, ok: await kick(id) })
}
