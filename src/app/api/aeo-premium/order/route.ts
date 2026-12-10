import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { normalizeSiteInput, UnsafeUrlError } from '@/lib/aeo/url-safety'
import { premiumEnabled, priceFor, stripeConfigured } from '@/lib/aeo/premium/config'
import { sendInternalAlert } from '@/lib/aeo/premium/email'
import { createPremiumCheckout } from '@/lib/aeo/premium/stripe'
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

export async function POST(req: Request) {
  if (!premiumEnabled()) return NextResponse.json({ error: 'Relatório Premium em breve.' }, { status: 503 })
  const rl = checkRateLimit(getClientIp(req))
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } },
    )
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
  const price = priceFor(input.promoCode)
  try {
    await store.update(job.id, {
      state: { answers: {}, pricing: { code: price.promoApplied ? input.promoCode!.trim() : null, cents: price.cents, fullCents: price.full } },
    })
  } catch (err) {
    console.error('[aeo-premium] gravar pricing no job falhou:', err)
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
