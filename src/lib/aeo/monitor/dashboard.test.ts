import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('../premium/kick', () => ({ kick: async () => true }))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void fn }))

import { GET } from '@/app/api/aeo-premium/admin/route'
import { buildDashboard, buildMonitorDashboard, paymentOrigin, type StatRow } from '../premium/dashboard'
import { MemoryStore, newToken, setStoreForTests } from '../premium/store'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'
import type { NewSubscription } from './types'

const NOW = new Date('2027-01-20T15:00:00Z')
const sub = (o: Partial<NewSubscription> & { created_at?: string } = {}) => ({
  status: 'active' as const, company: 'Acme', site_url: 'acme.com.br', email: 'a@acme.com.br', next_run_at: '2027-02-01T11:00:00Z', cancel_at: null,
  canceled_at: null, created_at: '2026-12-01T00:00:00Z', plan_interval: 'month' as const, price_cents: 19700, id: crypto.randomUUID(), ...o,
})
const row = (o: Partial<StatRow>): StatRow => ({
  id: crypto.randomUUID(), created_at: '2027-01-10T12:00:00Z', updated_at: '2027-01-10T12:30:00Z', status: 'done', stage: 'deliver', company: 'E',
  site_url: 'a.com.br', attempts: 1, error: null, tokens_in: 1, tokens_out: 1, cost_usd: 1, cost_brl: 5, usage_by_stage: {}, paid_at: '2027-01-10T12:01:00Z',
  finished_at: '2027-01-10T12:30:00Z', report_token: 'a'.repeat(48), payment_ref: { provider: 'monitor', subscription_id: 'x' }, pricing: null, ...o,
})

describe('painel: Monitor', () => {
  it('MRR = ativos x 197; em atraso e cancelado nao entram; proximas re-medicoes em ordem', () => {
    const d = buildMonitorDashboard(
      [
        sub({ company: 'B', next_run_at: '2027-02-05T11:00:00Z' }),
        sub({ company: 'A', next_run_at: '2027-02-01T11:00:00Z' }),
        sub({ status: 'past_due' }),
        sub({ status: 'canceled', next_run_at: null, canceled_at: '2027-01-15T00:00:00Z', company: 'C' }),
      ],
      [row({ cost_brl: 5, cost_usd: 1 }), row({ cost_brl: 7, cost_usd: 1.4, created_at: '2026-10-01T00:00:00Z' }), row({ payment_ref: { provider: 'stripe' }, cost_brl: 99 })],
      NOW,
    )
    expect(d).toMatchObject({ active: 2, pastDue: 1, canceled: 1, mrrCents: 2 * 19700, cost30Brl: 5, cost30Usd: 1 })
    expect(d.marginBrl).toBe(394 - 5)
    expect(d.upcoming.map((u) => u.company)).toEqual(['A', 'B'])
    expect(d.canceledList[0]).toMatchObject({ company: 'C', canceledAt: '2027-01-15T00:00:00Z' })
  })

  it('rodada do Monitor nao vira "origem nao registrada" nem entra na margem do avulso', () => {
    expect(paymentOrigin({ payment_ref: { provider: 'monitor' }, pricing: null })).toBe('monitor')
    const d = buildDashboard(
      [row({ payment_ref: { provider: 'stripe', amount_total: 9900 }, pricing: { code: null, cents: 9900, fullCents: 9900 }, cost_brl: 5 }), row({ cost_brl: 40 })],
      [], NOW,
    )
    expect(d.totals.revenue.unregistered.jobs).toBe(0)
    expect(d.totals.revenue.monitorRounds).toMatchObject({ jobs: 1, costBrl: 40 })
    expect(d.totals.estimatedMarginBrl).toBe(99 - 5)
    expect(d.totals.cost.brl).toBe(45)
  })
})

describe('API admin ?dashboard=1', () => {
  beforeEach(() => {
    process.env.AEO_STORE = 'memory'
    process.env.AEO_ADMIN_TOKEN = 'admin-tok'
    ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
    resetMonitorMemory()
    setStoreForTests(new MemoryStore())
    setMonitorStoreForTests(new MemoryMonitorStore())
  })
  it('inclui o bloco monitor; tabela ausente nao derruba o painel', async () => {
    await getMonitorStore().upsertFromCheckout({
      stripe_subscription_id: 'sub_1', stripe_customer_id: 'c', status: 'active', name: 'M', company: 'Acme', email: 'm@a.com', whatsapp: null, site_url: 'a.com',
      competitors: ['b.com'], pitch: null, lgpd: true, token: newToken(), plan_interval: 'month', price_cents: 19700, next_run_at: '2027-02-01T00:00:00Z',
      last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null,
    })
    const req = () => new Request('https://x.test/api/aeo-premium/admin?dashboard=1', { headers: { authorization: 'Bearer admin-tok' } })
    const ok = await (await GET(req())).json()
    expect(ok.monitor).toMatchObject({ active: 1, mrrCents: 19700 })
    vi.spyOn(getMonitorStore(), 'list').mockRejectedValueOnce(new Error('relation does not exist'))
    const missing = await (await GET(req())).json()
    expect(missing.monitor).toBeNull()
    expect(missing.totals).toBeTruthy()
  })
})
