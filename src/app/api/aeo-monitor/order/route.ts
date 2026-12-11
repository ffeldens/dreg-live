import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { rateHit } from '@/lib/aeo/premium/ratelimit'
import { stripeConfigured } from '@/lib/aeo/premium/config'
import { sendInternalAlert } from '@/lib/aeo/premium/email'
import { normalizeSiteInput, UnsafeUrlError } from '@/lib/aeo/url-safety'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { getMonitorStore } from '@/lib/aeo/monitor/store'
import { createMonitorCheckout, metadataTooLong, orderMetadata } from '@/lib/aeo/monitor/stripe'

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
  lgpd: z.literal(true, { errorMap: () => ({ message: 'É preciso aceitar o contato.' }) }),
  website: z.string().max(0).optional(), // honeypot
})

/** Cria a Checkout Session de assinatura. A assinatura so nasce no webhook, depois do pagamento. */
export async function POST(req: Request) {
  if (!monitorEnabled()) return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 })
  const rl = checkRateLimit(getClientIp(req))
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds ?? 60) } },
    )
  }
  const ipHit = await rateHit('monitor-order-ip', getClientIp(req), 20, 600)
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
    // sem "www.": "www.acme.com.br" e "acme.com.br" sao a mesma marca (o pipeline ja trata assim)
    const host = (v: string) => normalizeSiteInput(v).hostname.replace(/^www\./, '')
    site = host(input.siteUrl)
    for (const c of input.competitors.filter(Boolean)) {
      const h = host(c)
      if (h !== site && !rivals.includes(h)) rivals.push(h)
    }
  } catch (err) {
    const msg = err instanceof UnsafeUrlError ? err.message : 'URL inválida.'
    return NextResponse.json({ error: `Confira as URLs: ${msg}` }, { status: 400 })
  }
  if (rivals.length < 1) {
    return NextResponse.json({ error: 'Informe pelo menos 1 concorrente (diferente do seu site).' }, { status: 400 })
  }

  const email = input.email.toLowerCase()
  try {
    if (await getMonitorStore().findLive(email, site)) {
      return NextResponse.json({ error: 'Já existe uma assinatura ativa para este e-mail e este site. Use o link de gerenciamento que enviamos por e-mail ou escreva para contato@salesclub.com.br.' }, { status: 409 })
    }
  } catch (err) {
    console.error('[aeo-monitor] consulta de assinatura existente falhou (migration 0008 rodou?):', err)
    return NextResponse.json({ error: 'Não conseguimos registrar o pedido agora. Tente novamente.' }, { status: 500 })
  }

  const order = { name: input.name, company: input.company, email, whatsapp: input.whatsapp, site, competitors: rivals, pitch: input.pitch || null }
  if (metadataTooLong(orderMetadata(order))) {
    return NextResponse.json({ error: 'Os endereços informados ficaram longos demais. Use só o domínio de cada site.' }, { status: 400 })
  }
  if (!stripeConfigured()) {
    await sendInternalAlert(`Assinatura Monitor SEM checkout configurado: ${input.company}`, [
      'STRIPE_SECRET_KEY não está configurada; o cliente viu "enviaremos o link de pagamento por e-mail".',
      `${input.name} <${email}> | WhatsApp ${input.whatsapp}`,
      `Site: ${site} | Concorrentes: ${rivals.join(', ')}`,
    ])
    return NextResponse.json({ ok: true, checkoutUrl: null })
  }
  try {
    return NextResponse.json({ ok: true, checkoutUrl: await createMonitorCheckout(order) })
  } catch (err) {
    console.error('[aeo-monitor] Stripe checkout falhou:', err)
    await sendInternalAlert('Monitor: falha ao criar Checkout Session', [`${email}: ${err instanceof Error ? err.message : err}`])
    return NextResponse.json({ error: 'Não conseguimos iniciar o pagamento agora. Tente novamente em instantes.' }, { status: 502 })
  }
}
