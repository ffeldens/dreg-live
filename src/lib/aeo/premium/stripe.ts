import 'server-only'
import Stripe from 'stripe'
import { siteBase } from './config'
import type { JobRow } from './types'

let client: Stripe | null = null
/** `forWebhook`: validar assinatura nao chama a API, entao nao exige a secret key. */
export function getStripe(forWebhook = false): Stripe {
  if (client) return client
  const key = (process.env.STRIPE_SECRET_KEY || '').trim() || (forWebhook ? 'sk_unused_for_webhook_verification' : '')
  if (!key) throw new Error('STRIPE_SECRET_KEY nao configurada.')
  client = new Stripe(key, { timeout: 25_000, maxNetworkRetries: 1 })
  return client
}

/**
 * Cria a Checkout Session do relatorio premium. O id do job vai em
 * client_reference_id e metadata (volta no webhook: vinculo sem heuristica).
 * Sem payment_method_types: a conta Stripe decide os metodos (cartao, Pix...).
 */
export async function createPremiumCheckout(job: Pick<JobRow, 'id' | 'email' | 'company'>, price: { cents: number; promoApplied: boolean }): Promise<string> {
  const base = siteBase()
  const meta = { job_id: job.id, product: 'aeo-geo-premium', promo: price.promoApplied ? '1' : '0' }
  // Preco dinamico (price_data) a partir dos cents de config: o cobrado nunca diverge do exibido.
  // STRIPE_PREMIUM_PRICE_ID foi aposentado: um Price fixo nao acomoda o codigo promocional.
  const session = await getStripe().checkout.sessions.create({
    mode: 'payment',
    client_reference_id: job.id,
    customer_email: job.email,
    metadata: meta,
    payment_intent_data: { metadata: meta },
    locale: 'pt-BR',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'brl',
          unit_amount: price.cents,
          product_data: {
            name: 'Relatório Premium AEO e GEO',
            description: 'Visibilidade real nas IAs (ChatGPT, Perplexity, Claude e Gemini) comparada a até 3 concorrentes.',
          },
        },
      },
    ],
    success_url: `${base}/aeo-geo/premium/obrigado?job=${job.id}`,
    cancel_url: `${base}/aeo-geo/premium?cancelado=1`,
  })
  if (!session.url) throw new Error('Stripe nao retornou a URL do checkout.')
  return session.url
}
