import 'server-only'

/** Chave geral do Monitor: sem AEO_MONITOR_ENABLED=1 a LP responde 404 e o cron ignora. */
export const monitorEnabled = (): boolean => {
  const v = (process.env.AEO_MONITOR_ENABLED || '').trim().toLowerCase()
  return v === '1' || v === 'true'
}

/**
 * Planos do Monitor. A fase 1 so vende o mensal; o anual entra aqui depois (intervalo de cobranca
 * e preco ficam gravados na assinatura, e a re-medicao e sempre mensal, independente do intervalo).
 */
export type PlanInterval = 'month' | 'year'
export const MONITOR_PLANS: Record<PlanInterval, { cents: number; months: number }> = {
  month: { cents: 19_700, months: 1 },
  year: { cents: 0, months: 12 }, // reservado: preco do anual ainda nao definido, nao e vendido
}
export const MONITOR_PRICE_CENTS = MONITOR_PLANS.month.cents

/** Valor mensal equivalente de uma assinatura (base do MRR). */
export function monthlyCents(sub: { plan_interval: PlanInterval; price_cents: number }): number {
  return Math.round(sub.price_cents / MONITOR_PLANS[sub.plan_interval].months)
}

/** Price recorrente pre-criado no Stripe (opcional). Vazio = preco inline (price_data). */
export const monitorPriceId = (): string => (process.env.STRIPE_MONITOR_PRICE_ID || '').trim()
/** Configuracao do Customer Portal (opcional). Vazio = a configuracao padrao da conta. */
export const portalConfigId = (): string => (process.env.STRIPE_PORTAL_CONFIGURATION_ID || '').trim()

export const monitorUrl = (base: string) => `${base}/aeo-geo/monitor`
export const evolutionUrl = (base: string, token: string) => `${base}/aeo-geo/m/${token}`
export const portalUrl = (base: string, token: string) => `${base}/aeo-geo/m/${token}/portal`
