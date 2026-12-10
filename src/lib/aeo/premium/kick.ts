import 'server-only'
import { adminToken, siteBase } from './config'

/**
 * Dispara uma invocacao da fila (/api/aeo-premium/process), que responde 202
 * na hora e roda um lote em background. Encadeia-se sozinha ate terminar.
 */
export async function kick(jobId?: string, failures = 0): Promise<boolean> {
  const token = adminToken()
  if (!token) {
    console.error('[aeo-premium] AEO_ADMIN_TOKEN ausente: nao da para disparar a fila.')
    return false
  }
  try {
    const base = (process.env.AEO_INTERNAL_BASE_URL || siteBase()).replace(/\/$/, '')
    const res = await fetch(`${base}/api/aeo-premium/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, failures }),
      signal: AbortSignal.timeout(10_000),
    })
    return res.ok
  } catch (err) {
    console.error('[aeo-premium] kick falhou:', err)
    return false
  }
}
