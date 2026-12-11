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
  pricing: { code: string | null; cents: number; fullCents: number } | null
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

export function buildDashboard(rows: StatRow[], leadDates: string[], now = new Date(), totalLeads = leadDates.length) {
  const days = lastDays(now)
  const idx = new Map(days.map((d, i) => [d, i]))
  const reportsPerDay = days.map((date) => ({ date, count: 0 }))
  const costPerDay = days.map((date) => ({ date, usd: 0, brl: 0 }))
  const leadsPerDay = days.map((date) => ({ date, count: 0 }))

  const byStatus: Record<string, number> = { pending_payment: 0, paid: 0, processing: 0, done: 0, failed: 0 }
  const revenue: Record<string, { jobs: number; cents: number }> = {}
  const providers: Record<string, { usd: number; requests: number; inTok: number; outTok: number }> = {}
  let costUsd = 0
  let costBrl = 0
  let maxCostUsd = 0
  let maxCostBrl = 0
  let doneCostUsd = 0
  let doneCostBrl = 0
  let doneCount = 0
  let grossCents = 0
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
      const cents = n(j.pricing?.cents)
      const label = j.pricing?.code ?? (j.pricing ? 'cheio' : 'sem registro')
      const b = (revenue[label] ??= { jobs: 0, cents: 0 })
      b.jobs++
      b.cents += cents
      grossCents += cents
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
      promo: j.pricing?.code ?? (j.pricing ? 'cheio' : null),
      priceCents: j.pricing ? n(j.pricing.cents) : null,
      reportPath: j.status === 'done' ? `/aeo-geo/r/${j.report_token}` : null,
    }))

  const grossBrl = grossCents / 100
  const leads30 = leadsPerDay.reduce((s, d) => s + d.count, 0)
  return {
    generatedAt: now.toISOString(),
    totals: {
      jobs: rows.length,
      byStatus,
      reportsGenerated: byStatus.done ?? 0,
      revenue: {
        grossCents,
        byCode: Object.entries(revenue).map(([code, v]) => ({ code, ...v })).sort((a, b) => b.cents - a.cents),
        jobsWithoutPricing: noPricing,
      },
      cost: {
        usd: r4(costUsd), brl: r2(costBrl),
        avgPerReportUsd: doneCount ? r4(doneCostUsd / doneCount) : 0,
        avgPerReportBrl: doneCount ? r2(doneCostBrl / doneCount) : 0,
        maxPerReportUsd: r4(maxCostUsd), maxPerReportBrl: r2(maxCostBrl),
      },
      // Receita bruta paga - custo de API de todos os jobs (inclui falhos). Sem taxas do Stripe nem impostos.
      estimatedMarginBrl: r2(grossBrl - costBrl),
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
