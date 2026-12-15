import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { rateHit } from '@/lib/aeo/premium/ratelimit'
import { normalizeSiteInput, UnsafeUrlError } from '@/lib/aeo/url-safety'
import { activateJob } from '@/lib/aeo/premium/activate'
import { premiumEnabled, priceFor, siteBase, stripeConfigured } from '@/lib/aeo/premium/config'
import { sendInternalAlert } from '@/lib/aeo/premium/email'
import { createPremiumCheckout } from '@/lib/aeo/premium/stripe'
import { defaultEngineTier } from '@/lib/aeo/premium/llm'
import { getStore, newToken } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const maxDuration = 30

const schema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(120),
  company: z.string().trim().min(2, 'Informe sua empresa.').max(120),
  email: z.string().trim().email('E-mail inválido.').max(200),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => /^\d{10,11}$/.test(v), 'WhatsApp inválido (informe DDD e número).'),
  siteUrl: z.string().trim().min(3).max(300),
  competitors: z.array(z.string().trim().max(300)).max(3),
  pitch: z.string().trim().max(400).optional(),
  promoCode: z.string().trim().max(60).optional(),
  lgpd: z.literal(true, { errorMap: () => ({ message: 'É preciso aceitar o contato.' }) }),
  website: z.string().max(0).optional(), // honeypot
})

// Codigo gratuito vaza facil: limites proprios (nao afetam o fluxo pago).
const FREE_PER_EMAIL = 2

export async function POST(req: Request) {
  if (!premiumEnabled()) return NextResponse.json({ error: 'Relatório Premium em breve.' }, { status: 503 })
  const rl = checkRateLimit(getClientIp(req))
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } },
    )
  }
  const ipHit = await rateHit('order-ip', getClientIp(req), 30, 600) // persistente, generoso: so barra flood
  if (!ipHit.allowed) {
    return NextResponse.json({ error: 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' }, { status: 429, headers: { 'Retry-After': String(ipHit.retryAfterSeconds) } })
  }
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    if ((body as { website?: unknown })?.website) return NextResponse.json({ ok: true })
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, { status: 400 })
  }
  const input = parsed.data

  let site: string
  const rivals: string[] = []
  try {
    site = normalizeSiteInput(input.siteUrl).hostname
    for (const c of input.competitors.filter(Boolean)) {
      const h = normalizeSiteInput(c).hostname
      if (h !== site && !rivals.includes(h)) rivals.push(h)
    }
  } catch (err) {
    const msg = err instanceof UnsafeUrlError ? err.message : 'URL inválida.'
    return NextResponse.json({ error: `Confira as URLs: ${msg}` }, { status: 400 })
  }
  if (rivals.length < 1) {
    return NextResponse.json({ error: 'Informe pelo menos 1 concorrente (diferente do seu site).' }, { status: 400 })
  }

  const price = priceFor(input.promoCode)
  const free = price.promoApplied && price.cents === 0
  if (free) {
    if (!(await rateHit('order-free-ip', getClientIp(req), 3, 3600)).allowed) {
      return NextResponse.json({ error: 'Muitos pedidos gratuitos deste dispositivo. Tente mais tarde ou pague pelo valor cheio sem o código.' }, { status: 429 })
    }
    if ((await getStore().countFreeByEmail(input.email)) >= FREE_PER_EMAIL) {
      return NextResponse.json({ error: 'Este e-mail já usou o limite de relatórios gratuitos. Remova o código para continuar pelo valor cheio.' }, { status: 429 })
    }
  }

  const store = getStore()
  let job
  try {
    job = await store.create({
      name: input.name,
      company: input.company,
      email: input.email.toLowerCase(),
      whatsapp: input.whatsapp,
      site_url: site,
      competitor_urls: rivals,
      pitch: input.pitch || null,
      lgpd: true,
      report_token: newToken(),
    })
  } catch (err) {
    console.error('[aeo-premium] criar job falhou (migration 0006 rodou?):', err)
    return NextResponse.json({ error: 'Não conseguimos registrar o pedido agora. Tente novamente.' }, { status: 500 })
  }

  // Preco decidido so aqui no servidor; codigo invalido segue a preco cheio (nao bloqueia a compra).
  try {
    await store.update(job.id, {
      state: { answers: {}, pricing: { code: price.code, cents: price.cents, fullCents: price.full }, engineTier: defaultEngineTier() },
    })
  } catch (err) {
    console.error('[aeo-premium] gravar pricing no job falhou:', err)
  }

  if (free) {
    const paid = await activateJob(job.id, { provider: 'promo', code: price.code, at: new Date().toISOString() })
    if (!paid) return NextResponse.json({ error: 'Não conseguimos registrar o pedido agora. Tente novamente.' }, { status: 500 })
    await sendInternalAlert(`Relatório GRATUITO por código: ${input.company}`, [
      `Código usado: ${price.code} (R$ 0). Job ${job.id} | ${input.name} <${job.email}>`,
      `Site: ${site} | Concorrentes: ${rivals.join(', ')}`,
    ])
    return NextResponse.json({ ok: true, jobId: job.id, checkoutUrl: null, redirectUrl: `${siteBase()}/aeo-geo/premium/obrigado?job=${job.id}` })
  }

  if (!stripeConfigured()) {
    await sendInternalAlert(`Novo pedido SEM checkout configurado: ${input.company}`, [
      'STRIPE_SECRET_KEY não está configurada; o cliente viu "enviaremos o link de pagamento por e-mail".',
      `Job ${job.id} | ${input.name} <${job.email}> | WhatsApp ${input.whatsapp}`,
      `Site: ${site} | Concorrentes: ${rivals.join(', ')}`,
    ])
    return NextResponse.json({ ok: true, jobId: job.id, checkoutUrl: null })
  }

  try {
    const checkoutUrl = await createPremiumCheckout(job, price)
    return NextResponse.json({ ok: true, jobId: job.id, checkoutUrl })
  } catch (err) {
    console.error('[aeo-premium] Stripe checkout falhou:', err)
    await sendInternalAlert('Falha ao criar Checkout Session', [`Job ${job.id} (${job.email}): ${err instanceof Error ? err.message : err}`])
    return NextResponse.json({ error: 'Não conseguimos iniciar o pagamento agora. Tente novamente em instantes.' }, { status: 502 })
  }
}
