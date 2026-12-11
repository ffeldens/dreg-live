import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('./kick', () => ({ kick: async () => true }))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void fn }))

import { GET } from '@/app/api/aeo-premium/admin/route'
import sitemap from '@/app/sitemap'
import { buildDashboard, providerOf, type StatRow } from './dashboard'
import { MemoryStore, getStore, newToken, setStoreForTests } from './store'

const NOW = new Date('2026-12-11T15:00:00Z')
const row = (o: Partial<StatRow>): StatRow => ({
  id: crypto.randomUUID(), created_at: '2026-12-10T12:00:00Z', updated_at: '2026-12-10T12:30:00Z', status: 'done', stage: 'deliver',
  company: 'E', site_url: 'a.com.br', attempts: 1, error: null, tokens_in: 1000, tokens_out: 500, cost_usd: 1, cost_brl: 5,
  usage_by_stage: {}, paid_at: '2026-12-10T12:01:00Z', finished_at: '2026-12-10T12:30:00Z', report_token: 'a'.repeat(48),
  payment_ref: { provider: 'stripe', amount_total: 9900 }, pricing: { code: null, cents: 9900, fullCents: 9900 }, ...o,
})

describe('buildDashboard', () => {
  it('soma receita por codigo, custo, medio/maximo e margem so de jobs pagos/concluidos', () => {
    const d = buildDashboard([
      row({ cost_usd: 1, cost_brl: 5 }),
      row({ cost_usd: 3, cost_brl: 15, payment_ref: { provider: 'stripe', amount_total: 4700 }, pricing: { code: 'SALESCLUBE', cents: 4700, fullCents: 9900 } }),
      row({ cost_usd: 2, cost_brl: 10, payment_ref: { provider: 'promo' }, pricing: { code: 'MUDACAO27', cents: 0, fullCents: 9900 } }),
      row({ status: 'pending_payment', paid_at: null, cost_usd: 0, cost_brl: 0, finished_at: null }),
      row({ status: 'failed', payment_ref: { provider: 'stripe', amount_total: 9900 }, cost_usd: 0.5, cost_brl: 2.5, error: 'x'.repeat(500), stage: 'queries' }),
    ], [], NOW)
    expect(d.totals.byStatus).toMatchObject({ done: 3, failed: 1, pending_payment: 1 })
    expect(d.totals.reportsGenerated).toBe(3)
    expect(d.totals.revenue.stripeCents).toBe(9900 + 4700 + 9900)
    expect(Object.fromEntries(d.totals.revenue.byCode.map((c) => [c.code, c.cents]))).toEqual({ cheio: 19800, SALESCLUBE: 4700, MUDACAO27: 0 })
    expect(d.totals.cost.usd).toBe(6.5)
    expect(d.totals.cost.avgPerReportUsd).toBe(2)
    expect(d.totals.cost.maxPerReportBrl).toBe(15)
    expect(d.totals.estimatedMarginBrl).toBe(245 - 32.5)
    expect(d.failures.items[0]!.error).toHaveLength(200)
  })

  it('separa receita Stripe de cortesia (admin, promo, preco 0) e origem nao registrada', () => {
    const d = buildDashboard([
      row({ cost_brl: 5 }),
      row({ cost_brl: 6, payment_ref: { provider: 'admin' }, pricing: { code: null, cents: 9900, fullCents: 9900 } }),
      row({ cost_brl: 7, payment_ref: { provider: 'promo' }, pricing: { code: 'MUDACAO27', cents: 0, fullCents: 9900 } }),
      row({ cost_brl: 8, payment_ref: null, pricing: { code: 'MUDACAO27', cents: 0, fullCents: 9900 } }),
      row({ cost_brl: 9, payment_ref: null, pricing: { code: null, cents: 9900, fullCents: 9900 } }),
      row({ cost_brl: 1, payment_ref: null, paid_at: null, status: 'pending_payment' }),
    ], [], NOW)
    const r = d.totals.revenue
    expect(r.stripeCents).toBe(9900)
    expect(r.stripeJobs).toBe(1)
    expect(r.courtesy).toMatchObject({ jobs: 3, tableCents: 29700, costBrl: 21 })
    expect(r.unregistered).toEqual({ jobs: 1, tableCents: 9900 })
    expect(d.totals.estimatedMarginBrl).toBe(99 - 36)
  })

  it('Stripe modo teste (livemode false) nao e receita; true e ausente (jobs antigos) sao', () => {
    const d = buildDashboard([
      row({ cost_brl: 5, payment_ref: { provider: 'stripe', amount_total: 4700, livemode: false }, pricing: null }),
      row({ cost_brl: 5, payment_ref: { provider: 'stripe', amount_total: 4700, livemode: true } }),
      row({ cost_brl: 5, payment_ref: { provider: 'stripe', amount_total: 9900 } }),
    ], [], NOW)
    const r = d.totals.revenue
    expect(r.stripeCents).toBe(4700 + 9900)
    expect(r.stripeJobs).toBe(2)
    expect(r.stripeTest).toEqual({ jobs: 1, cents: 4700, costUsd: 1, costBrl: 5 })
    expect(r.byCode.find((c) => c.code === 'sem registro')).toMatchObject({ origin: 'stripe_test', cents: 0 })
  })

  it('series de 30 dias no fuso de Sao Paulo, presos e consumo por provedor', () => {
    const d = buildDashboard([
      row({ created_at: '2026-12-11T01:00:00Z', finished_at: '2026-12-11T02:00:00Z', cost_brl: 4, usage_by_stage: {
        'queries:chatgpt': { inTok: 10, outTok: 5, requests: 2, usd: 0.1 }, 'queries:claude': { inTok: 1, outTok: 1, requests: 1, usd: 0.2 }, extract: { inTok: 3, outTok: 3, requests: 1, usd: 0.05 },
      } }),
      row({ status: 'processing', updated_at: '2026-12-11T14:00:00Z', stage: 'technical', finished_at: null }),
      row({ status: 'processing', updated_at: '2026-12-11T14:55:00Z', finished_at: null }),
    ], ['2026-12-11T13:00:00Z', '2026-12-11T14:00:00Z', '2026-12-01T10:00:00Z', '2025-01-01T00:00:00Z'], NOW, 99)
    expect(d.series.reportsPerDay).toHaveLength(30)
    // 01:00Z de 11/12 ainda e 10/12 em Sao Paulo (UTC-3)
    expect(d.series.costPerDay.find((x) => x.date === '2026-12-10')!.brl).toBeGreaterThanOrEqual(4)
    expect(d.series.reportsPerDay.find((x) => x.date === '2026-12-10')!.count).toBe(1)
    expect(d.failures.stuck.map((s) => s.stage)).toEqual(['technical'])
    expect(d.free.leadsPerDay.find((x) => x.date === '2026-12-11')!.count).toBe(2)
    expect(d.free.leads30).toBe(3)
    expect(d.free.leadsTotal).toBe(99)
    expect(d.free.estimatedTeaserUsd30).toBe(0.0039)
    expect(d.providers.openai!.requests).toBe(2)
    expect(d.providers.anthropic!.usd).toBe(0.2)
    expect(d.providers.internal!.usd).toBe(0.05)
    expect(providerOf('queries:perplexity')).toBe('perplexity')
  })

  it('so expoe o link do relatorio de jobs concluidos', () => {
    const d = buildDashboard([row({}), row({ status: 'processing', finished_at: null })], [], NOW)
    expect(d.latest.filter((j) => j.reportPath).length).toBe(1)
  })
})

describe('GET /api/aeo-premium/admin?dashboard=1', () => {
  beforeEach(() => {
    process.env.AEO_STORE = 'memory'
    process.env.AEO_ADMIN_TOKEN = 'admin-tok'
    ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
    setStoreForTests(new MemoryStore())
  })
  const req = (auth?: string) => new Request('https://x.test/api/aeo-premium/admin?dashboard=1', { headers: auth ? { authorization: auth } : {} })

  it('sem token e 401 e nao vaza nada', async () => {
    const res = await GET(req())
    expect(res.status).toBe(401)
    expect(await res.text()).not.toContain('totals')
  })

  it('com token devolve os agregados do store', async () => {
    const store = getStore()
    const j = await store.create({ name: 'T', company: 'E', email: 'c@e.com', whatsapp: null, site_url: 'a.com.br', competitor_urls: [], pitch: null, lgpd: true, report_token: newToken() })
    await store.update(j.id, { status: 'done', paid_at: new Date().toISOString(), cost_usd: 1.5, cost_brl: 7.5, payment_ref: { provider: 'stripe', amount_total: 4700 }, state: { answers: {}, pricing: { code: 'SALESCLUBE', cents: 4700, fullCents: 9900 } } })
    const body = await (await GET(req('Bearer admin-tok'))).json()
    expect(body.totals.reportsGenerated).toBe(1)
    expect(body.totals.revenue.byCode).toEqual([{ code: 'SALESCLUBE', jobs: 1, cents: 4700, origin: 'stripe' }])
    expect(body.totals.cost.usd).toBe(1.5)
  })

  it('a pagina admin fica fora do sitemap', () => {
    expect(sitemap().some((s) => s.url.includes('admin'))).toBe(false)
  })
})
