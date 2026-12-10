import 'server-only'
import { adminToken, siteBase } from './config'

const ATTEMPTS = 3
const TRY_MS = 5_000

/**
 * Dispara uma invocacao da fila (/api/aeo-premium/process), que responde 202
 * na hora e roda um lote em background. Encadeia-se sozinha ate terminar.
 * Tenta ate 3 vezes (rede/deploy trocando); o pior caso (~16s) cabe na folga que o lote deixa nos 60s.
 * Se todas falharem, quem religa e o cron de 5 min.
 */
export async function kick(jobId?: string, failures = 0): Promise<boolean> {
  const token = adminToken()
  if (!token) {
    console.error('[aeo-premium] AEO_ADMIN_TOKEN ausente: nao da para disparar a fila.')
    return false
  }
  const base = (process.env.AEO_INTERNAL_BASE_URL || siteBase()).replace(/\/$/, '')
  for (let i = 1; i <= ATTEMPTS; i++) {
    try {
      const res = await fetch(`${base}/api/aeo-premium/process`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, failures }),
        signal: AbortSignal.timeout(TRY_MS),
      })
      if (res.ok) return true
      console.error(`[aeo-premium] kick ${i}/${ATTEMPTS}: HTTP ${res.status}`)
    } catch (err) {
      console.error(`[aeo-premium] kick ${i}/${ATTEMPTS} falhou:`, err)
    }
    if (i < ATTEMPTS) await new Promise((r) => setTimeout(r, 500))
  }
  return false
}
