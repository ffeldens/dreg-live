import 'server-only'
import { brandId } from '../brand'
import { siteBase } from '../premium/config'
import { getStripe } from '../premium/stripe'
import { formatBRL } from '../premium/config'
import { evolutionUrl, MONITOR_PRICE_CENTS, monitorPriceId, monitorUrl, portalConfigId } from './config'

export interface MonitorOrder {
  name: string
  company: string
  email: string
  whatsapp: string
  site: string
  competitors: string[]
  pitch: string | null
}

export const PRODUCT_TAG = 'aeo-monitor'
const META_MAX = 500 // limite do Stripe por valor de metadata

/** Metadata que carrega o formulario ate o webhook (a assinatura nasce so no pagamento: sem job "pendente"). */
export function orderMetadata(o: MonitorOrder): Record<string, string> {
  return {
    product: PRODUCT_TAG,
    name: o.name,
    company: o.company,
    email: o.email,
    whatsapp: o.whatsapp,
    site: o.site,
    competitors: o.competitors.join(','),
    pitch: o.pitch ?? '',
    lgpd: '1',
    // So marcas novas levam a tag: Sales Club segue com a metadata historica, e o webhook le ausente como 'salesclub'.
    ...(brandId() !== 'salesclub' ? { brand: brandId() } : {}),
  }
}

/** true se algum valor estoura o limite do Stripe (o pedido e recusado antes de criar a sessao). */
export const metadataTooLong = (m: Record<string, string>) => Object.values(m).some((v) => v.length > META_MAX)

/**
 * Checkout de assinatura mensal. Usa STRIPE_MONITOR_PRICE_ID se definida; senao cria o preco recorrente
 * inline (price_data, interval month). Metadata vai na sessao E na assinatura (qualquer evento recupera os dados).
 */
export async function createMonitorCheckout(o: MonitorOrder): Promise<string> {
  const base = siteBase()
  const meta = orderMetadata(o)
  const priceId = monitorPriceId()
  const session = await getStripe().checkout.sessions.create({
    mode: 'subscription',
    customer_email: o.email,
    metadata: meta,
    subscription_data: { metadata: meta, description: 'Monitor AEO e GEO (mensal)' },
    locale: 'pt-BR',
    custom_text: {
      submit: {
        message: `Assinatura mensal de ${formatBRL(MONITOR_PRICE_CENTS)}, cobrada todo mês até você cancelar. Cancele quando quiser pelo link enviado por e-mail, sem multa.`,
      },
    },
    line_items: [
      priceId
        ? { price: priceId, quantity: 1 }
        : {
            quantity: 1,
            price_data: {
              currency: 'brl',
              unit_amount: MONITOR_PRICE_CENTS,
              recurring: { interval: 'month' },
              product_data: {
                name: 'Monitor AEO e GEO',
                description: 'Re-medição mensal da visibilidade nas IAs (ChatGPT, Perplexity, Claude e Gemini) contra até 3 concorrentes.',
              },
            },
          },
    ],
    success_url: `${monitorUrl(base)}/obrigado`,
    cancel_url: `${monitorUrl(base)}?cancelado=1`,
  })
  if (!session.url) throw new Error('Stripe nao retornou a URL do checkout.')
  return session.url
}

/** Sessao do Customer Portal (curta duracao: gerada na hora do clique, nunca embutida em e-mail). */
export async function createPortalSession(customerId: string, token: string): Promise<string> {
  const cfg = portalConfigId()
  const s = await getStripe().billingPortal.sessions.create({
    customer: customerId,
    return_url: evolutionUrl(siteBase(), token),
    ...(cfg ? { configuration: cfg } : {}),
  })
  return s.url
}
