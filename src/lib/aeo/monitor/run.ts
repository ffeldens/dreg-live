import 'server-only'
import { kick } from '../premium/kick'
import { defaultEngineTier } from '../premium/llm'
import { getStore, newToken } from '../premium/store'
import type { JobRow } from '../premium/types'
import type { SubscriptionRow } from './types'

export type RunKind = 'first' | 'monthly'

/**
 * Cria uma rodada de medicao: um job do pipeline premium (cliente + concorrentes juntos), ja "pago" com
 * payment_ref.provider = 'monitor' (o cliente paga pela assinatura, nao por job), e dispara a fila.
 * O kick e best-effort: se falhar, o cron de 5 min do premium religa o job.
 */
export async function startMonitorRun(sub: SubscriptionRow, kind: RunKind, livemode?: boolean): Promise<JobRow> {
  const store = getStore()
  const job = await store.create({
    name: sub.name,
    company: sub.company,
    email: sub.email,
    whatsapp: sub.whatsapp,
    site_url: sub.site_url,
    competitor_urls: sub.competitors,
    pitch: sub.pitch,
    lgpd: true,
    report_token: newToken(),
    brand: sub.brand, // a rodada herda a marca da assinatura (ausente = marca da instancia)
  })
  // Tier efetivo gravado no state (AEO_DEFAULT_ENGINE_TIER; ausente = economic).
  await store.update(job.id, { state: { answers: {}, engineTier: defaultEngineTier() } })
  const paid = await store.markPaid(job.id, {
    provider: 'monitor',
    subscription_id: sub.id,
    stripe_subscription_id: sub.stripe_subscription_id,
    kind,
    ...(livemode === undefined ? {} : { livemode }),
    at: new Date().toISOString(),
  })
  if (!paid) throw new Error(`monitor: nao consegui marcar o job ${job.id} como pago`)
  await kick(job.id)
  return paid
}
