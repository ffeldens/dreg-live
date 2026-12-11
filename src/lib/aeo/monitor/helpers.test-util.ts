import type Stripe from 'stripe'
import type { RoundReport } from './types'

/** Relatorio minimo de uma rodada: [key, label, host, share%, presenca%]. */
export type Row = [string, string, string, number, number]
export const round = (at: string, rows: Row[]): RoundReport =>
  ({
    generatedAt: at,
    company: 'Acme',
    host: 'acme.com.br',
    brands: rows.map(([key, label, host]) => ({ key, label, host })),
    overall: rows.map(([key, label, host, sharePct, presencePct]) => ({ key, label, host, mentioned: 0, total: 0, presencePct, sharePct })),
  }) as unknown as RoundReport

export const META = {
  product: 'aeo-monitor', name: 'Maria Silva', company: 'Acme', email: 'maria@acme.com.br', whatsapp: '11999998888',
  site: 'acme.com.br', competitors: 'rival.com.br,outro.com.br', pitch: 'Consultoria B2B', lgpd: '1',
}

export const ev = (type: string, object: unknown, id = `evt_${Math.random().toString(36).slice(2)}`): Stripe.Event =>
  ({ id, type, livemode: false, data: { object } }) as unknown as Stripe.Event

export const checkoutSession = (over: Record<string, unknown> = {}) => ({
  id: 'cs_1', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer: 'cus_1', metadata: META,
  customer_details: { email: 'maria@acme.com.br' }, ...over,
})
