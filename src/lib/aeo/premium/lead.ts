import 'server-only'
import { getBrand } from '../brand'
import type { JobRow } from './types'

const LEAD_ENDPOINT = process.env.SITE_LEAD_URL || 'https://salesclub.com.br/api/lead'

/** Best-effort: lead premium (pagamento confirmado) no site oficial -> Pipedrive + planilha. */
export async function postPremiumLead(job: JobRow): Promise<boolean> {
  // Veja-IA: sem envio ao site do Sales Club (nem Pipedrive). O proprio pedido (aeo_premium_jobs) e o lead;
  // false mantem lead_posted_at nulo, ja que nada foi postado.
  if (!getBrand().leads.postToSite) return false
  try {
    const res = await fetch(process.env.SITE_LEAD_URL || LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        nome: job.name,
        email: job.email,
        whatsapp: job.whatsapp ?? '',
        empresa: job.company,
        consentimento: true,
        source: 'aeo-geo-premium',
        produto: 'aeo-geo-premium',
        mensagem: `AEO/GEO PREMIUM (${(job.payment_ref as { provider?: string } | null)?.provider === 'promo' ? 'cortesia, codigo promocional' : 'pago'}). Site: ${job.site_url} | Concorrentes: ${job.competitor_urls.join(', ')} | Job: ${job.id}`,
        page_url: 'https://diagnostico.mudacao.com.br/aeo-geo/premium',
      }),
    })
    if (!res.ok) console.error('[aeo-premium] lead premium respondeu', res.status, (await res.text()).slice(0, 300))
    return res.ok
  } catch (err) {
    console.error('[aeo-premium] POST lead premium falhou:', err)
    return false
  }
}
