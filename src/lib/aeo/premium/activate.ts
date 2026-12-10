import 'server-only'
import { kick } from './kick'
import { postPremiumLead } from './lead'
import { getStore } from './store'
import type { JobRow } from './types'

/**
 * Pagamento confirmado: pending_payment -> paid (atomico, idempotente),
 * lead 'aeo-geo-premium' no site oficial e disparo da fila.
 * Retorna null se o job nao existe ou ja nao estava pendente.
 */
export async function activateJob(jobId: string, paymentRef: Record<string, unknown>): Promise<JobRow | null> {
  const store = getStore()
  const job = await store.markPaid(jobId, paymentRef)
  if (!job) return null
  const posted = await postPremiumLead(job)
  if (posted) await store.update(job.id, { lead_posted_at: new Date().toISOString() })
  await kick(job.id)
  return job
}
