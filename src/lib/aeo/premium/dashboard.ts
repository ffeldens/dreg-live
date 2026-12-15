import { monthlyCents } from '../monitor/config'
import type { SubscriptionRow } from '../monitor/types'
import type { JobStatus, StageUsage } from './types'

/** Estimativa por teaser free (US$), medida nos logs "[aeo-geo] teaser". Nao esta no banco. */
export const TEASER_USD_EST = 0.0013
/** processing sem atualizacao ha mais que isto = preso (o lock dura 75 s e o cron religa a cada poucos minutos). */
export const STUCK_MS = 10 * 60_000
const TZ = 'America/Sao_Paulo'
const DAYS = 30

/** Linha enxuta do job para agregacao (sem state pesado nem report). */
export interface StatRow {
  id: string
  created_at: string
  updated_at: string
  status: JobStatus
  stage: string
  company: string
  site_url: string
  attempts: number
  error: string | null
  tokens_in: number
  tokens_out: number
  cost_usd: number
  cost_brl: number
  usage_by_stage: Record<string, StageUsage> | null
  paid_at: string | null
  finished_at: string | null
  report_token: string
  /** gravado na ativacao: provider 'stripe' (webhook, com amount_total), 'admin' (mark_paid) ou 'promo' (codigo de preco 0). */
  payment_ref: { provider?: string; amount_total?: number | null; subscription_id?: string; livemode?: boolean } | null
  pricing: { code: string | null; cents: number; fullCents: number } | null
  /** tier dos motores (state.engineTier); ausente = economic */
  engineTier?: 'economic' | 'robust' | null
  /** marca do job (migracao 0010); linhas antigas = 'salesclub' */
  brand?: 'salesclub' | 'vejaia'
}

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const r2 = (v: number) => Math.round(v * 100) / 100
const r4 = (v: number) => Math.round(v * 1e4) / 1e4

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
/** "2026-12-11" no fuso de Sao Paulo. */
export const dayKey = (d: Date | string) => dayFmt.format(typeof d === 'string' ? new Date(d) : d)

/** Os ultimos `days` dias (inclusive hoje), do mais antigo ao mais novo. */
export function lastDays(now: Date, days = DAYS): string[] {
  const out: string[] = []
  for (let i = days - 1; i >= 0; i--) out.push(dayKey(new Date(now.getTime() - i * 86_400_000)))
  return out
}

/** Rotulo do provedor de cada bucket de usage_by_stage. As etapas internas usam o fallback Anthropic > OpenAI > Gemini. */
export function providerOf(bucket: string): 'openai' | 'anthropic' | 'perplexity' | 'gemini' | 'internal' {
  switch (bucket.replace(/^queries:/, '')) {
    case 'chatgpt': return 'openai'
    case 'claude': return 'anthropic'
    case 'perplexity': return 'perplexity'
    case 'gemini': return 'gemini'
    default: return 'internal'
  }
}

export type PaymentOrigin = 'stripe' | 'stripe_test' | 'courtesy' | 'unregistered' | 'monitor'
/** Dinheiro real so se o webhook do Stripe ativou o job. admin/promo/preco 0 = cortesia; sem provider conhecido = nao registrada. */
export function paymentOrigin(j: Pick<StatRow, 'payment_ref' | 'pricing'>): PaymentOrigin {
  const p = j.payment_ref?.provider
  if (p === 'monitor') return 'monitor' // rodada de assinatura: custo conta, receita esta no bloco do Monitor
  // livemode gravado pelo webhook: false = pagamento de modo teste (cartao 4242), nao e receita. Ausente (jobs antigos) = receita.
  if (p === 'stripe') return j.payment_ref?.livemode === false ? 'stripe_test' : 'stripe'
  if (p === 'admin' || p === 'promo') return 'courtesy'
  if (j.pricing && n(j.pricing.cents) === 0) return 'courtesy'
  return 'unregistered'
}

export function buildDashboard(rows: StatRow[], leadDates: string[], now = new Date(), totalLeads = leadDates.length) {
  const days = lastDays(now)
  const idx = new Map(days.map((d, i) => [d, i]))
  const reportsPerDay = days.map((date) => ({ date, count: 0 }))
  const costPerDay = days.map((date) => ({ date, usd: 0, brl: 0 }))
  const leadsPerDay = days.map((date) => ({ date, count: 0 }))

  const byStatus: Record<string, number> = { pending_payment: 0, paid: 0, processing: 0, done: 0, failed: 0 }
  const revenue: Record<string, { jobs: number; cents: number; origin: PaymentOrigin | 'mixed' }> = {}
  const origins = {
    stripe: { jobs: 0, cents: 0 },
    courtesy: { jobs: 0, tableCents: 0, costUsd: 0, costBrl: 0 },
    stripeTest: { jobs: 0, cents: 0, costUsd: 0, costBrl: 0 },
    unregistered: { jobs: 0, tableCents: 0 },
    monitor: { jobs: 0, costUsd: 0, costBrl: 0 },
  }
  const providers: Record<string, { usd: number; requests: number; inTok: number; outTok: number }> = {}
  let costUsd = 0
  let costBrl = 0
  let maxCostUsd = 0
  let maxCostBrl = 0
  let doneCostUsd = 0
  let doneCostBrl = 0
  let doneCount = 0
  let noPricing = 0

  for (const j of rows) {
    byStatus[j.status] = (byStatus[j.status] ?? 0) + 1
    const usd = n(j.cost_usd)
    const brl = n(j.cost_brl)
    costUsd += usd
    costBrl += brl
    const ci = idx.get(dayKey(j.created_at))
    if (ci !== undefined) {
      costPerDay[ci]!.usd += usd
      costPerDay[ci]!.brl += brl
    }
    for (const [bucket, u] of Object.entries(j.usage_by_stage ?? {})) {
      const p = (providers[providerOf(bucket)] ??= { usd: 0, requests: 0, inTok: 0, outTok: 0 })
      p.usd += n(u.usd)
      p.requests += n(u.requests)
      p.inTok += n(u.inTok)
      p.outTok += n(u.outTok)
    }
    if (j.status === 'done') {
      doneCount++
      doneCostUsd += usd
      doneCostBrl += brl
      maxCostUsd = Math.max(maxCostUsd, usd)
      maxCostBrl = Math.max(maxCostBrl, brl)
      const di = idx.get(dayKey(j.finished_at ?? j.updated_at))
      if (di !== undefined) reportsPerDay[di]!.count++
    }
    if (j.paid_at) {
      if (!j.pricing) noPricing++
      const origin = paymentOrigin(j)
      if (origin === 'monitor') {
        origins.monitor.jobs++
        origins.monitor.costUsd += usd
        origins.monitor.costBrl += brl
        continue
      }
      const tableCents = n(j.pricing?.fullCents ?? j.pricing?.cents)
      // Receita Stripe = o que o Stripe cobrou (amount_total); sem ele, o preco gravado no job.
      const cents = origin === 'stripe' ? n(j.payment_ref?.amount_total ?? j.pricing?.cents) : n(j.pricing?.cents)
      const label = j.pricing?.code ?? (j.pricing ? 'cheio' : 'sem registro')
      const b = (revenue[label] ??= { jobs: 0, cents: 0, origin })
      if (b.origin !== origin) b.origin = 'mixed'
      b.jobs++
      if (origin === 'stripe') {
        b.cents += cents
        origins.stripe.jobs++
        origins.stripe.cents += cents
      } else if (origin === 'stripe_test') {
        origins.stripeTest.jobs++
        origins.stripeTest.cents += n(j.payment_ref?.amount_total ?? j.pricing?.cents)
        origins.stripeTest.costUsd += usd
        origins.stripeTest.costBrl += brl
      } else if (origin === 'courtesy') {
        origins.courtesy.jobs++
        origins.courtesy.tableCents += tableCents
        origins.courtesy.costUsd += usd
        origins.courtesy.costBrl += brl
      } else {
        origins.unregistered.jobs++
        origins.unregistered.tableCents += tableCents
      }
    }
  }
  for (const d of leadDates) {
    const i = idx.get(dayKey(d))
    if (i !== undefined) leadsPerDay[i]!.count++
  }

  const stuck = rows
    .filter((j) => j.status === 'processing' && now.getTime() - new Date(j.updated_at).getTime() > STUCK_MS)
    .map((j) => ({ id: j.id, site: j.site_url, stage: j.stage, attempts: j.attempts, updatedAt: j.updated_at }))
  const failures = rows
    .filter((j) => j.status === 'failed')
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 20)
    .map((j) => ({
      id: j.id, site: j.site_url, stage: j.stage, attempts: j.attempts, at: j.updated_at,
      error: (j.error ?? '').slice(0, 200) || null,
    }))
  const latest = [...rows]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20)
    .map((j) => ({
      id: j.id, createdAt: j.created_at, company: j.company, site: j.site_url, status: j.status,
      costUsd: r4(n(j.cost_usd)), costBrl: r2(n(j.cost_brl)),
      tokensIn: n(j.tokens_in), tokensOut: n(j.tokens_out),
      tier: j.engineTier === 'robust' ? 'robust' : 'economic',
      promo: j.pricing?.code ?? (j.pricing ? 'cheio' : null),
      priceCents: j.pricing ? n(j.pricing.cents) : null,
      reportPath: j.status === 'done' ? `/aeo-geo/r/${j.report_token}` : null,
    }))

  const stripeBrl = origins.stripe.cents / 100
  const leads30 = leadsPerDay.reduce((s, d) => s + d.count, 0)
  return {
    generatedAt: now.toISOString(),
    totals: {
      jobs: rows.length,
      byStatus,
      reportsGenerated: byStatus.done ?? 0,
      revenue: {
        // Receita real: so jobs ativados pelo webhook do Stripe.
        stripeCents: origins.stripe.cents,
        stripeJobs: origins.stripe.jobs,
        // Nao e receita: valor de tabela que teria sido cobrado + custo de API que a casa banca.
        courtesy: {
          jobs: origins.courtesy.jobs, tableCents: origins.courtesy.tableCents,
          costUsd: r4(origins.courtesy.costUsd), costBrl: r2(origins.courtesy.costBrl),
        },
        // Pagamentos do Stripe em modo teste (payment_ref.livemode === false): fora da receita, como as cortesias.
        stripeTest: {
          jobs: origins.stripeTest.jobs, cents: origins.stripeTest.cents,
          costUsd: r4(origins.stripeTest.costUsd), costBrl: r2(origins.stripeTest.costBrl),
        },
        // Pagos sem payment_ref conhecido (jobs antigos): nao classificados, fora da receita.
        unregistered: origins.unregistered,
        monitorRounds: { jobs: origins.monitor.jobs, costUsd: r4(origins.monitor.costUsd), costBrl: r2(origins.monitor.costBrl) },
        byCode: Object.entries(revenue).map(([code, v]) => ({ code, ...v })).sort((a, b) => b.cents - a.cents),
        jobsWithoutPricing: noPricing,
      },
      cost: {
        usd: r4(costUsd), brl: r2(costBrl),
        avgPerReportUsd: doneCount ? r4(doneCostUsd / doneCount) : 0,
        avgPerReportBrl: doneCount ? r2(doneCostBrl / doneCount) : 0,
        maxPerReportUsd: r4(maxCostUsd), maxPerReportBrl: r2(maxCostBrl),
      },
      // Receita Stripe - custo de API de todos os jobs (inclui falhos). Sem taxas do Stripe nem impostos.
      // Custo das rodadas do Monitor fica de fora: a receita delas (assinatura) tambem esta fora, e o Monitor tem margem propria.
      estimatedMarginBrl: r2(stripeBrl - (costBrl - origins.monitor.costBrl)),
    },
    series: { reportsPerDay, costPerDay: costPerDay.map((d) => ({ ...d, usd: r4(d.usd), brl: r2(d.brl) })) },
    failures: { failed: byStatus.failed ?? 0, items: failures, stuck },
    latest,
    free: {
      leadsPerDay, leads30, leadsTotal: totalLeads,
      teaserUsdPerReport: TEASER_USD_EST, estimatedTeaserUsd30: r4(leads30 * TEASER_USD_EST), isEstimate: true,
    },
    providers: Object.fromEntries(
      Object.entries(providers).map(([k, v]) => [k, { ...v, usd: r4(v.usd) }]),
    ),
  }
}
export type Dashboard = ReturnType<typeof buildDashboard>

// ---------------------------------------------------------------- Monitor (assinaturas)

export interface MonitorDashboard {
  available: boolean
  active: number
  pastDue: number
  canceled: number
  /** MRR = assinaturas ativas x valor mensal (R$ 197 hoje). past_due nao entra. */
  mrrCents: number
  /** Custo de API das rodadas do Monitor nos ultimos 30 dias e margem aproximada (MRR - custo). */
  cost30Brl: number
  cost30Usd: number
  marginBrl: number
  upcoming: { id: string; company: string; site: string; email: string; nextRunAt: string; scheduledEnd: string | null }[]
  canceledList: { id: string; company: string; email: string; canceledAt: string | null; createdAt: string }[]
  pastDueList: { id: string; company: string; email: string }[]
}

export function buildMonitorDashboard(
  subs: Pick<SubscriptionRow, 'id' | 'status' | 'company' | 'site_url' | 'email' | 'next_run_at' | 'cancel_at' | 'canceled_at' | 'created_at' | 'plan_interval' | 'price_cents'>[],
  rows: Pick<StatRow, 'payment_ref' | 'created_at' | 'cost_usd' | 'cost_brl'>[],
  now = new Date(),
): MonitorDashboard {
  const active = subs.filter((s) => s.status === 'active')
  const mrrCents = active.reduce((sum, s) => sum + monthlyCents(s), 0)
  const since = now.getTime() - 30 * 86_400_000
  let cost30Usd = 0
  let cost30Brl = 0
  for (const r of rows) {
    if (r.payment_ref?.provider !== 'monitor' || new Date(r.created_at).getTime() < since) continue
    cost30Usd += n(r.cost_usd)
    cost30Brl += n(r.cost_brl)
  }
  return {
    available: true,
    active: active.length,
    pastDue: subs.filter((s) => s.status === 'past_due').length,
    canceled: subs.filter((s) => s.status === 'canceled').length,
    mrrCents,
    cost30Brl: r2(cost30Brl),
    cost30Usd: r4(cost30Usd),
    marginBrl: r2(mrrCents / 100 - cost30Brl),
    upcoming: active
      .filter((s) => s.next_run_at)
      .sort((a, b) => a.next_run_at!.localeCompare(b.next_run_at!))
      .slice(0, 15)
      .map((s) => ({ id: s.id, company: s.company, site: s.site_url, email: s.email, nextRunAt: s.next_run_at!, scheduledEnd: s.cancel_at })),
    canceledList: subs
      .filter((s) => s.status === 'canceled')
      .sort((a, b) => (b.canceled_at ?? b.created_at).localeCompare(a.canceled_at ?? a.created_at))
      .slice(0, 15)
      .map((s) => ({ id: s.id, company: s.company, email: s.email, canceledAt: s.canceled_at, createdAt: s.created_at })),
    pastDueList: subs.filter((s) => s.status === 'past_due').map((s) => ({ id: s.id, company: s.company, email: s.email })),
  }
}
