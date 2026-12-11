import Stripe from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const kicks: Array<string | undefined> = []
const mails: Array<{ subject: string; to: unknown }> = []
vi.mock('server-only', () => ({}))
vi.mock('../premium/kick', () => ({ kick: async (id?: string) => { kicks.push(id); return true } }))
vi.mock('resend', () => ({
  Resend: class { emails = { send: async (a: { subject: string; to: unknown }) => { mails.push(a); return { data: { id: 'm1' }, error: null } } } },
}))

import { POST } from '@/app/api/aeo-geo/stripe-webhook/route'
import { MemoryStore, getStore, setStoreForTests } from '../premium/store'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'
import { handleMonitorEvent, isMonitorEvent, mapStatus } from './webhook'
import { checkoutSession, ev, META } from './helpers.test-util'

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.RESEND_API_KEY = 'rk'
  kicks.length = 0
  mails.length = 0
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
  resetMonitorMemory()
  setStoreForTests(new MemoryStore())
  setMonitorStoreForTests(new MemoryMonitorStore())
})

const sub = (over: Record<string, unknown> = {}) => ({ id: 'sub_1', status: 'active', customer: 'cus_1', cancel_at: null, ...over })

describe('webhook do Monitor', () => {
  it('checkout de assinatura paga: cria assinatura, job (provider monitor) e dispara a primeira medicao', async () => {
    const out = await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    expect(out.outcome).toBe('subscribed')
    const row = (await getMonitorStore().getByStripeId('sub_1'))!
    expect(row).toMatchObject({
      status: 'active', email: 'maria@acme.com.br', site_url: 'acme.com.br', competitors: ['rival.com.br', 'outro.com.br'],
      stripe_customer_id: 'cus_1', plan_interval: 'month', price_cents: 19700, last_job_id: out.jobId,
    })
    expect(row.token).toMatch(/^[a-f0-9]{48}$/)
    // proxima medicao: +1 mes
    const gap = new Date(row.next_run_at!).getTime() - Date.now()
    expect(gap).toBeGreaterThan(27 * 86_400_000)
    expect(gap).toBeLessThan(32 * 86_400_000)
    const job = (await getStore().get(out.jobId!))!
    expect(job).toMatchObject({ status: 'paid', site_url: 'acme.com.br', competitor_urls: ['rival.com.br', 'outro.com.br'] })
    expect(job.payment_ref).toMatchObject({ provider: 'monitor', subscription_id: row.id, kind: 'first' })
    expect(kicks).toEqual([job.id])
    expect(mails.some((m) => /Nova assinatura do Monitor/.test(m.subject))).toBe(true)
  })

  it('reentrega do mesmo evento nao duplica assinatura nem job', async () => {
    const e = ev('checkout.session.completed', checkoutSession(), 'evt_same')
    const a = await handleMonitorEvent(e)
    const b = await handleMonitorEvent(e)
    expect(b.outcome).toBe('duplicate')
    expect((await getMonitorStore().list()).length).toBe(1)
    expect((await getStore().list(10)).length).toBe(1)
    expect(kicks).toHaveLength(1)
    expect(a.jobId).toBeTruthy()
  })

  it('checkout.session.async_payment_succeeded tambem ativa; payment_status unpaid aguarda', async () => {
    expect((await handleMonitorEvent(ev('checkout.session.completed', checkoutSession({ payment_status: 'unpaid' })))).outcome).toBe('pending:unpaid')
    expect(await getMonitorStore().list()).toHaveLength(0)
    expect((await handleMonitorEvent(ev('checkout.session.async_payment_succeeded', checkoutSession()))).outcome).toBe('subscribed')
  })

  it('metadata incompleta nao cria nada e alerta o Felipe', async () => {
    const out = await handleMonitorEvent(ev('checkout.session.completed', checkoutSession({ metadata: { ...META, competitors: '' } })))
    expect(out.outcome).toBe('incomplete_metadata')
    expect(await getMonitorStore().list()).toHaveLength(0)
    expect(mails.some((m) => /dados incompletos/.test(m.subject))).toBe(true)
  })

  it('invoice.paid reativa assinatura em atraso e nao cria nova rodada', async () => {
    await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    const row = (await getMonitorStore().getByStripeId('sub_1'))!
    await getMonitorStore().update(row.id, { status: 'past_due' })
    const inv = { id: 'in_1', billing_reason: 'subscription_cycle', parent: { subscription_details: { subscription: 'sub_1' } } }
    expect((await handleMonitorEvent(ev('invoice.paid', inv))).outcome).toBe('reactivated')
    expect((await getMonitorStore().getById(row.id))!.status).toBe('active')
    expect((await handleMonitorEvent(ev('invoice.paid', inv))).outcome).toBe('invoice_noted')
    expect(await getStore().list(10)).toHaveLength(1) // so a primeira rodada
  })

  it('invoice.paid de outra assinatura (outro produto da conta) e ignorada', async () => {
    const out = await handleMonitorEvent(ev('invoice.paid', { id: 'in_9', parent: { subscription_details: { subscription: 'sub_outra' } } }))
    expect(out.outcome).toMatch(/^ignored/)
  })

  it('customer.subscription.updated: past_due pausa; cancelamento agendado guarda cancel_at; volta a active', async () => {
    await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    const get = async () => (await getMonitorStore().getByStripeId('sub_1'))!
    await handleMonitorEvent(ev('customer.subscription.updated', sub({ status: 'past_due' })))
    expect((await get()).status).toBe('past_due')
    await handleMonitorEvent(ev('customer.subscription.updated', sub({ status: 'active', cancel_at: 1_800_000_000 })))
    expect(await get()).toMatchObject({ status: 'active', cancel_at: new Date(1_800_000_000 * 1000).toISOString() })
    await handleMonitorEvent(ev('customer.subscription.updated', sub({ status: 'active', cancel_at: null })))
    expect((await get()).cancel_at).toBeNull()
  })

  it('customer.subscription.deleted cancela e para a re-medicao; evento velho nao ressuscita', async () => {
    await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    const out = await handleMonitorEvent(ev('customer.subscription.deleted', sub({ status: 'canceled', canceled_at: 1_790_000_000, ended_at: 1_790_000_000 })))
    expect(out.outcome).toBe('canceled')
    const row = (await getMonitorStore().getByStripeId('sub_1'))!
    expect(row).toMatchObject({ status: 'canceled', next_run_at: null, canceled_at: new Date(1_790_000_000 * 1000).toISOString() })
    expect((await handleMonitorEvent(ev('customer.subscription.updated', sub({ status: 'active' })))).outcome).toBe('already_canceled')
    expect((await getMonitorStore().getByStripeId('sub_1'))!.status).toBe('canceled')
  })

  it('mapeia status do Stripe', () => {
    expect(['active', 'trialing', 'past_due', 'unpaid', 'paused', 'canceled', 'incomplete'].map(mapStatus)).toEqual(['active', 'active', 'past_due', 'past_due', 'past_due', 'canceled', null])
  })

  it('so e do Monitor o checkout em mode subscription com product aeo-monitor, mais eventos de assinatura/fatura', () => {
    expect(isMonitorEvent(ev('checkout.session.completed', checkoutSession()))).toBe(true)
    expect(isMonitorEvent(ev('checkout.session.completed', checkoutSession({ metadata: { product: 'aeo-geo-premium' } })))).toBe(false)
    expect(isMonitorEvent(ev('checkout.session.completed', checkoutSession({ mode: 'payment' })))).toBe(false)
    expect(isMonitorEvent(ev('invoice.paid', {}))).toBe(true)
    expect(isMonitorEvent(ev('charge.succeeded', {}))).toBe(false)
  })
})

describe('rota do webhook (assinatura Stripe de verdade)', () => {
  const secret = 'whsec_test_monitor'
  const call = async (type: string, object: unknown, livemode = false) => {
    const payload = JSON.stringify({ id: `evt_${Math.random().toString(36).slice(2)}`, object: 'event', type, livemode, data: { object } })
    const header = new Stripe('sk_test_x').webhooks.generateTestHeaderString({ payload, secret })
    return POST(new Request('https://x.test/api/aeo-geo/stripe-webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': header } }))
  }
  beforeEach(() => {
    process.env.STRIPE_WEBHOOK_SECRET = secret
    process.env.STRIPE_SECRET_KEY = 'sk_test_abc'
  })

  it('assinatura valida de checkout de assinatura chega ao Monitor', async () => {
    const res = await call('checkout.session.completed', checkoutSession())
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, outcome: 'subscribed' })
    expect(await getMonitorStore().list()).toHaveLength(1)
  })

  it('assinatura invalida e 400; livemode incompativel com a chave e 400', async () => {
    const bad = await POST(new Request('https://x.test/w', { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=00' } }))
    expect(bad.status).toBe(400)
    expect((await call('checkout.session.completed', checkoutSession(), true)).status).toBe(400)
  })

  it('o avulso continua como antes: checkout de pagamento do premium nao e tratado como Monitor', async () => {
    const res = await call('checkout.session.completed', { id: 'cs_2', mode: 'payment', payment_status: 'paid', metadata: { product: 'aeo-geo-premium' }, client_reference_id: null })
    expect(await res.json()).toMatchObject({ ok: true, ignored: 'sem job' })
    expect(await getMonitorStore().list()).toHaveLength(0)
  })

  it('falha transitoria vira 500 para o Stripe reenviar', async () => {
    const spy = vi.spyOn(getMonitorStore(), 'upsertFromCheckout').mockRejectedValueOnce(new Error('db fora'))
    const res = await call('checkout.session.completed', checkoutSession())
    expect(res.status).toBe(500)
    spy.mockRestore()
    expect((await call('checkout.session.completed', checkoutSession())).status).toBe(200) // reentrega funciona
    expect(await getMonitorStore().list()).toHaveLength(1)
  })
})
