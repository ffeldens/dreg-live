import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('./kick', () => ({ kick: async () => true }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async () => ({ data: { id: 'm' }, error: null }) } } }))

import { defaultEngineTier } from './llm'
import { MemoryStore, getStore, newToken, setStoreForTests } from './store'
import { startMonitorRun } from '../monitor/run'
import { teaserEngines } from '../teaser'
import type { SubscriptionRow } from '../monitor/types'

const ENVS = ['AEO_DEFAULT_ENGINE_TIER', 'AEO_ADMIN_TOKEN', 'AEO_PREMIUM_ENABLED', 'AEO_PROMO_CODES', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'AEO_OPENAI_MODEL', 'AEO_ANTHROPIC_MODEL']
const saved: Record<string, string | undefined> = {}
beforeEach(() => {
  for (const k of ENVS) { saved[k] = process.env[k]; delete process.env[k] }
  process.env.AEO_STORE = 'memory'
  process.env.AEO_ADMIN_TOKEN = 'admin-tok'
  setStoreForTests(new MemoryStore())
})
afterEach(() => {
  for (const k of ENVS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] }
})

const sub = { id: 's1', name: 'Maria', company: 'Acme', email: 'maria@acme.com.br', whatsapp: '11999998888', site_url: 'acme.com.br', competitors: ['rival.com.br'], pitch: null, brand: undefined, stripe_subscription_id: 'sub_1' } as unknown as SubscriptionRow

async function order(email: string, ip: string, promoCode?: string) {
  process.env.AEO_PREMIUM_ENABLED = '1'
  process.env.AEO_PROMO_CODES = 'MUDACAO27:0'
  const { POST } = await import('../../../app/api/aeo-premium/order/route')
  const res = await POST(new Request('http://x/api/aeo-premium/order', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ name: 'Teste', company: 'Empresa', email, whatsapp: '51999999999', siteUrl: 'salesclub.com.br', competitors: ['rokkets.com.br'], lgpd: true, promoCode }),
  }))
  return { res, body: await res.json() }
}
async function admin(body: Record<string, unknown>) {
  const { POST } = await import('../../../app/api/aeo-premium/admin/route')
  const res = await POST(new Request('http://x/admin', { method: 'POST', headers: { authorization: 'Bearer admin-tok' }, body: JSON.stringify({ action: 'create', name: 'Sonda', company: 'Acme', email: 's@acme.com.br', siteUrl: 'acme.com.br', competitors: ['rival.com.br'], ...body }) }))
  const j = (await res.json()) as { jobId: string; engineTier: string }
  if (!j.jobId) throw new Error(JSON.stringify(j))
  return j
}

describe('AEO_DEFAULT_ENGINE_TIER', { timeout: 30000 }, () => {
  it('defaultEngineTier: ausente, vazio ou invalido = economic; robust (qualquer caixa/espaco) = robust', () => {
    for (const v of [undefined, '', 'economic', 'ultra']) {
      if (v === undefined) delete process.env.AEO_DEFAULT_ENGINE_TIER; else process.env.AEO_DEFAULT_ENGINE_TIER = v
      expect(defaultEngineTier()).toBe('economic')
    }
    process.env.AEO_DEFAULT_ENGINE_TIER = ' Robust '
    expect(defaultEngineTier()).toBe('robust')
  })

  it('env ausente: order (gratis por codigo), monitor e admin sem tier nascem economic', async () => {
    const o = await order('a@x.com', '10.1.0.1', 'mudacao27')
    expect(o.res.status).toBe(200)
    expect((await getStore().get(o.body.jobId))!.state.engineTier).toBe('economic')
    const m = await startMonitorRun(sub, 'first')
    expect((await getStore().get(m.id))!.state.engineTier).toBe('economic')
    const a = await admin({})
    expect(a.engineTier).toBe('economic')
    expect((await getStore().get(a.jobId))!.state.engineTier).toBe('economic')
  })

  it('env robust: order (cortesia e preco cheio), monitor primeira e mensal nascem robust', async () => {
    process.env.AEO_DEFAULT_ENGINE_TIER = 'robust'
    const free = await order('b@x.com', '10.1.0.2', 'mudacao27')
    expect((await getStore().get(free.body.jobId))!.state.engineTier).toBe('robust')
    expect((await getStore().get(free.body.jobId))!.state.pricing).toMatchObject({ code: 'MUDACAO27', cents: 0 })
    const full = await order('c@x.com', '10.1.0.3') // sem Stripe configurado: o job ja foi criado com o tier antes do checkout
    const jobs = await getStore().list(50)
    const fullJob = jobs.find((j) => j.id !== free.body.jobId && j.email === 'c@x.com')!
    expect(fullJob.state.engineTier).toBe('robust')
    void full
    for (const kind of ['first', 'monthly'] as const) {
      const m = await startMonitorRun(sub, kind)
      expect((await getStore().get(m.id))!.state.engineTier).toBe('robust')
    }
  })

  it('env robust: admin sem tier segue o default; admin com tier explicito vence (nos dois sentidos)', async () => {
    process.env.AEO_DEFAULT_ENGINE_TIER = 'robust'
    const sem = await admin({})
    expect(sem.engineTier).toBe('robust')
    const eco = await admin({ engineTier: 'economic' })
    expect(eco.engineTier).toBe('economic')
    expect((await getStore().get(eco.jobId))!.state.engineTier).toBe('economic')
    delete process.env.AEO_DEFAULT_ENGINE_TIER
    const rob = await admin({ engineTier: 'robust' })
    expect((await getStore().get(rob.jobId))!.state.engineTier).toBe('robust')
  })

  it('teaser gratuito segue economic mesmo com a env robust', () => {
    process.env.AEO_DEFAULT_ENGINE_TIER = 'robust'
    process.env.OPENAI_API_KEY = 'k'
    process.env.ANTHROPIC_API_KEY = 'k'
    expect(teaserEngines().map((e) => [e.id, e.model, e.search])).toEqual([['chatgpt', 'gpt-4.1-mini', false], ['claude', 'claude-haiku-5-5', false]])
  })
})
