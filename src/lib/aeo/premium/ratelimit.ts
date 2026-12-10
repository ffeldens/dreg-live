import 'server-only'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

/**
 * Rate limit persistente (tabela aeo_rate_hits, janela deslizante) para os endpoints sensiveis.
 * Sem a tabela (migracao 0007) ou com AEO_STORE=memory, cai para contagem em memoria por instancia.
 * Nunca lanca: falha de infraestrutura nao pode derrubar o fluxo (fail-open para a memoria).
 */
export interface Hit {
  allowed: boolean
  retryAfterSeconds: number
}

const mem = new Map<string, number[]>()
let warned = false

function memoryHit(id: string, limit: number, windowMs: number): Hit {
  const now = Date.now()
  const arr = (mem.get(id) ?? []).filter((t) => now - t < windowMs)
  arr.push(now)
  mem.set(id, arr)
  if (mem.size > 5000) mem.clear()
  return arr.length > limit ? { allowed: false, retryAfterSeconds: Math.ceil((windowMs - (now - arr[0]!)) / 1000) } : { allowed: true, retryAfterSeconds: 0 }
}

/** Registra uma tentativa e diz se passou de `limit` na janela. */
export async function rateHit(bucket: string, key: string, limit: number, windowSec: number): Promise<Hit> {
  const id = `${bucket}:${key.toLowerCase()}`
  if (process.env.AEO_STORE === 'memory') return memoryHit(id, limit, windowSec * 1000)
  try {
    const db = getSupabaseAdminClient()
    const since = new Date(Date.now() - windowSec * 1000).toISOString()
    const ins = await db.from('aeo_rate_hits').insert({ bucket, key: key.toLowerCase() })
    if (ins.error) throw new Error(ins.error.message)
    const { count, error } = await db
      .from('aeo_rate_hits')
      .select('id', { count: 'exact', head: true })
      .eq('bucket', bucket)
      .eq('key', key.toLowerCase())
      .gte('at', since)
    if (error) throw new Error(error.message)
    if (Math.random() < 0.02) void db.from('aeo_rate_hits').delete().lt('at', new Date(Date.now() - 2 * 86_400_000).toISOString()).then(() => {})
    return (count ?? 0) > limit ? { allowed: false, retryAfterSeconds: windowSec } : { allowed: true, retryAfterSeconds: 0 }
  } catch (err) {
    if (!warned) {
      warned = true
      console.error('[aeo] rate limit persistente indisponivel (migracao 0007 aplicada?), usando memoria:', err)
    }
    return memoryHit(id, limit, windowSec * 1000)
  }
}
