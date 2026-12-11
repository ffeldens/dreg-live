import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const create = vi.fn(async (_p: unknown) => ({ url: 'https://checkout.stripe.com/c/pay/x' }))
const portalCreate = vi.fn(async (_p: unknown) => ({ url: 'https://billing.stripe.com/p/s' }))
vi.mock('../premium/stripe', () => ({ getStripe: () => ({ checkout: { sessions: { create } }, billingPortal: { sessions: { create: portalCreate } } }) }))

import { createMonitorCheckout, createPortalSession, metadataTooLong, orderMetadata } from './stripe'

const order = { name: 'Maria', company: 'Acme', email: 'm@acme.com.br', whatsapp: '11999998888', site: 'acme.com.br', competitors: ['rival.com.br'], pitch: null }
type Params = {
  mode: string; customer_email: string; metadata: Record<string, string>; subscription_data: { metadata: Record<string, string> }
  line_items: { price?: string; price_data?: { unit_amount: number; currency: string; recurring: { interval: string } } }[]
  success_url: string; cancel_url: string; custom_text: { submit: { message: string } }
}
const lastParams = () => create.mock.calls.at(-1)![0] as Params

beforeEach(() => {
  create.mockClear()
  portalCreate.mockClear()
  delete process.env.STRIPE_MONITOR_PRICE_ID
  delete process.env.STRIPE_PORTAL_CONFIGURATION_ID
})

describe('checkout de assinatura', () => {
  it('mode subscription, preco recorrente mensal de 19700 centavos inline e metadata na sessao e na assinatura', async () => {
    expect(await createMonitorCheckout(order)).toBe('https://checkout.stripe.com/c/pay/x')
    const p = lastParams()
    expect(p.mode).toBe('subscription')
    expect(p.line_items[0]!.price_data).toMatchObject({ currency: 'brl', unit_amount: 19700, recurring: { interval: 'month' } })
    expect(p.metadata).toMatchObject({ product: 'aeo-monitor', email: 'm@acme.com.br', site: 'acme.com.br', competitors: 'rival.com.br' })
    expect(p.subscription_data.metadata).toEqual(p.metadata)
    expect(p.customer_email).toBe('m@acme.com.br')
    expect(p.success_url).toMatch(/\/aeo-geo\/monitor\/obrigado$/)
    expect(p.custom_text.submit.message).toContain('R$ 197')
    expect(p.custom_text.submit.message).not.toMatch(/[\u2013\u2014]/)
  })
  it('usa STRIPE_MONITOR_PRICE_ID (com trim) quando definida', async () => {
    process.env.STRIPE_MONITOR_PRICE_ID = '  price_123  '
    await createMonitorCheckout(order)
    expect(lastParams().line_items[0]).toEqual({ price: 'price_123', quantity: 1 })
  })
  it('limite de metadata do Stripe (500) e detectado', () => {
    expect(metadataTooLong(orderMetadata(order))).toBe(false)
    expect(metadataTooLong(orderMetadata({ ...order, competitors: ['a'.repeat(300), 'b'.repeat(300)] }))).toBe(true)
  })
  it('portal: sessao curta com retorno para a pagina de evolucao e configuracao opcional', async () => {
    await createPortalSession('cus_1', 'f'.repeat(48))
    expect(portalCreate.mock.calls[0]![0]).toMatchObject({ customer: 'cus_1', return_url: expect.stringMatching(/\/aeo-geo\/m\/f{48}$/) })
    expect(portalCreate.mock.calls[0]![0]).not.toHaveProperty('configuration')
    process.env.STRIPE_PORTAL_CONFIGURATION_ID = ' bpc_1 '
    await createPortalSession('cus_1', 'f'.repeat(48))
    expect(portalCreate.mock.calls[1]![0]).toMatchObject({ configuration: 'bpc_1' })
  })
})
