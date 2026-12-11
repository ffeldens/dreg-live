import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const checkout = vi.fn(async (_o: unknown) => 'https://checkout.stripe.com/c/pay/ok')
vi.mock('./stripe', async (orig) => ({ ...(await orig<typeof import('./stripe')>()), createMonitorCheckout: (o: unknown) => checkout(o) }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async () => ({ data: { id: 'm' }, error: null }) } } }))

import { POST } from '@/app/api/aeo-monitor/order/route'
import { newToken } from '../premium/store'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'

const body = (o: Record<string, unknown> = {}) => ({
  name: 'Maria Silva', company: 'Acme', email: 'Maria@Acme.com.br', whatsapp: '(11) 99999-8888', siteUrl: 'https://www.acme.com.br/home',
  competitors: ['rival.com.br', '', 'acme.com.br'], pitch: 'Consultoria', lgpd: true, ...o,
})
let n = 0
const post = (b: unknown) =>
  POST(new Request('https://x.test/api/aeo-monitor/order', { method: 'POST', body: JSON.stringify(b), headers: { 'x-forwarded-for': `10.0.0.${++n}` } }))

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.AEO_MONITOR_ENABLED = '1'
  process.env.STRIPE_SECRET_KEY = 'sk_test_x'
  resetMonitorMemory()
  setMonitorStoreForTests(new MemoryMonitorStore())
  checkout.mockClear()
})

describe('POST /api/aeo-monitor/order', () => {
  it('sem a flag: 404', async () => {
    delete process.env.AEO_MONITOR_ENABLED
    expect((await post(body())).status).toBe(404)
    expect(checkout).not.toHaveBeenCalled()
  })
  it('pedido valido normaliza site e concorrentes e devolve a URL do checkout', async () => {
    const res = await post(body())
    expect(await res.json()).toEqual({ ok: true, checkoutUrl: 'https://checkout.stripe.com/c/pay/ok' })
    expect(checkout.mock.calls[0]![0]).toMatchObject({ email: 'maria@acme.com.br', whatsapp: '11999998888', site: 'acme.com.br', competitors: ['rival.com.br'] })
  })
  it('valida: sem concorrente, sem LGPD, e-mail ruim e honeypot', async () => {
    expect((await post(body({ competitors: ['acme.com.br'] }))).status).toBe(400)
    expect((await post(body({ lgpd: false }))).status).toBe(400)
    expect((await post(body({ email: 'x' }))).status).toBe(400)
    const bot = await post(body({ website: 'spam', lgpd: false }))
    expect(await bot.json()).toEqual({ ok: true })
    expect(checkout).not.toHaveBeenCalled()
  })
  it('assinatura ativa do mesmo e-mail e site: 409, sem nova sessao', async () => {
    await getMonitorStore().upsertFromCheckout({
      stripe_subscription_id: 'sub_1', stripe_customer_id: 'c', status: 'active', name: 'M', company: 'Acme', email: 'maria@acme.com.br', whatsapp: null,
      site_url: 'acme.com.br', competitors: ['rival.com.br'], pitch: null, lgpd: true, token: newToken(), plan_interval: 'month', price_cents: 19700,
      next_run_at: null, last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null,
    })
    expect((await post(body())).status).toBe(409)
    expect(checkout).not.toHaveBeenCalled()
  })
})
