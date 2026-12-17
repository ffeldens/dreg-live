import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { rateHit } from '@/lib/aeo/premium/ratelimit'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { analyzeSite } from '@/lib/aeo/analyze'
import { scoreSite } from '@/lib/aeo/scoring'
import { normalizeSiteInput, UnsafeUrlError } from '@/lib/aeo/url-safety'
import { getBrand } from '@/lib/aeo/brand'
import { sendAeoEmail } from '@/lib/aeo/email-aeo'
import { runTeaser, type TeaserResult } from '@/lib/aeo/teaser'
import { applyReferrerFallback, leadSourceFor, sanitizeUtm, type Utm } from '@/lib/aeo/utm'

export const runtime = 'nodejs'
export const maxDuration = 60

const schema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(120),
  company: z.string().trim().min(2, 'Informe sua empresa.').max(120),
  email: z.string().trim().email('E-mail inválido.').max(200),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    // Veja-IA: WhatsApp opcional (vazio passa). Sales Club: obrigatorio, como sempre.
    .refine((v) => /^\d{10,11}$/.test(v) || (v === '' && getBrand().id === 'vejaia'), 'WhatsApp inválido (informe DDD e número).'),
  siteUrl: z.string().trim().min(3).max(300),
  competitorUrl: z.string().trim().min(3).max(300),
  lgpd: z.literal(true, { errorMap: () => ({ message: 'É preciso aceitar o contato.' }) }),
  // honeypot: deve vir vazio
  website: z.string().max(0).optional(),
  // atribuicao por canal; nao confiavel, e re-sanitizada abaixo
  utm: z.unknown().optional(),
})

const LEAD_ENDPOINT = process.env.SITE_LEAD_URL || 'https://salesclub.com.br/api/lead'

/** Best-effort: lead no Supabase. Nunca lanca. */
async function saveLead(row: Record<string, unknown>): Promise<void> {
  try {
    const db = getSupabaseAdminClient()
    let { error } = await db.from('aeo_leads').insert(row)
    // Colunas opcionais ainda nao aplicadas (utm: migracao 0009; brand: F5 do plano da Veja-IA): nao perde o lead,
    // regrava sem a coluna que o banco recusou.
    for (const col of ['utm', 'brand']) {
      if (error && col in row && new RegExp(col, 'i').test(error.message)) {
        const { [col]: _drop, ...rest } = row
        void _drop
        row = rest
        ;({ error } = await db.from('aeo_leads').insert(row))
      }
    }
    if (error) console.error('[aeo-geo] aeo_leads insert falhou (tabela existe?):', error.message)
  } catch (err) {
    console.error('[aeo-geo] aeo_leads indisponivel:', err)
  }
}

/** Rastreio na nota do Pipedrive (vai na mensagem do lead): referrer e aviso de origem inferida. */
function traceNote(utm: Utm): string {
  return [
    utm.referrer ? ` | Referrer: ${utm.referrer}` : '',
    utm.utm_inferred ? ' | Origem inferida pelo referrer (sem UTM no link)' : '',
  ].join('')
}

/** Best-effort: mesmo caminho dos forms do site oficial (Pipedrive + planilha). */
async function postSiteLead(p: {
  name: string; company: string; email: string; whatsapp: string; siteUrl: string; competitorUrl: string
  scores: { mine: unknown; rival: unknown }
  utm: Utm
}): Promise<void> {
  try {
    const send = (source: string) => fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        nome: p.name,
        email: p.email,
        whatsapp: p.whatsapp,
        empresa: p.company,
        consentimento: true,
        source,
        produto: 'aeo-geo',
        mensagem: `Ferramenta AEO/GEO. Site: ${p.siteUrl} | Concorrente: ${p.competitorUrl} | Scores: ${JSON.stringify(p.scores)}${traceNote(p.utm)}`,
        page_url: 'https://diagnostico.mudacao.com.br/aeo-geo',
        utm_source: p.utm.utm_source,
        utm_medium: p.utm.utm_medium,
        utm_campaign: p.utm.utm_campaign,
      }),
    })
    const source = leadSourceFor(p.utm)
    let res = await send(source)
    // Site oficial ainda sem a variante (whitelist de origens): nao perde o lead, cai em aeo-geo.
    if (res.status === 422 && source !== 'aeo-geo') res = await send('aeo-geo')
    if (!res.ok) console.error('[aeo-geo] /api/lead do site oficial respondeu', res.status, (await res.text()).slice(0, 300))
  } catch (err) {
    console.error('[aeo-geo] POST /api/lead falhou:', err)
  }
}

export async function POST(req: Request) {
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
    const first = parsed.error.issues[0]?.message ?? 'Dados inválidos.'
    // Honeypot preenchido: responde como sucesso para nao sinalizar o bot.
    if ((body as { website?: unknown })?.website) return NextResponse.json({ ok: true })
    return NextResponse.json({ error: first }, { status: 400 })
  }
  const input = parsed.data
  const utm = applyReferrerFallback(sanitizeUtm(input.utm))

  // Persistente: teto generoso por IP (a ferramenta e usada em sala, mesmo wi-fi) e 3 por dia por e-mail de destino.
  const [byIp, byEmail] = await Promise.all([
    rateHit('geo-ip', getClientIp(req), 300, 600),
    rateHit('geo-email', input.email, 3, 86_400),
  ])
  if (!byIp.allowed || !byEmail.allowed) {
    return NextResponse.json(
      { error: byEmail.allowed ? 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' : 'Este e-mail já recebeu o limite de avaliações de hoje. Tente novamente amanhã.' },
      { status: 429, headers: { 'Retry-After': String(Math.max(byIp.retryAfterSeconds, byEmail.retryAfterSeconds, 60)) } },
    )
  }

  let mineUrl: URL, rivalUrl: URL
  try {
    mineUrl = normalizeSiteInput(input.siteUrl)
    rivalUrl = normalizeSiteInput(input.competitorUrl)
  } catch (err) {
    const msg = err instanceof UnsafeUrlError ? err.message : 'URL inválida.'
    return NextResponse.json({ error: `Confira as URLs: ${msg}` }, { status: 400 })
  }

  const brand = getBrand()
  const [mineA, rivalA] = await Promise.all([analyzeSite(mineUrl), analyzeSite(rivalUrl)])
  const mine = scoreSite(mineA)
  const rival = scoreSite(rivalA)
  const scores = { mine: mine.scores, rival: rival.scores }

  // Teaser de presenca em IAs: opcional, com prazo curto; qualquer falha = relatorio sai sem a secao.
  let teaser: TeaserResult | null = null
  try {
    teaser = await runTeaser({ company: input.company, mine: mineA, rival: rivalA })
  } catch (err) {
    console.error('[aeo-geo] teaser falhou (ignorado):', err)
  }

  const email = await sendAeoEmail(input.email, { name: input.name, company: input.company, mine, rival, teaser })

  // Efeitos laterais best-effort, depois do e-mail e sem derrubar a resposta.
  await Promise.all([
    saveLead({
      name: input.name,
      company: input.company,
      email: input.email,
      whatsapp: input.whatsapp || null,
      site_url: mineUrl.hostname,
      competitor_url: rivalUrl.hostname,
      scores,
      lgpd: true,
      // Sales Club: comportamento historico. Veja-IA: marca e origem ("veja-ia[-canal]") ficam so no Supabase;
      // a origem vai dentro do utm (jsonb) para nao depender de coluna nova ate a F5.
      ...(brand.leads.tag
        ? { brand: brand.leads.tag, utm: { ...utm, lead_source: leadSourceFor(utm, brand.leads.sourcePrefix) } }
        : Object.keys(utm).length ? { utm } : {}),
    }),
    // Veja-IA nao posta no endpoint do site do Sales Club (Pipedrive): o lead vive no Supabase.
    brand.leads.postToSite
      ? postSiteLead({
          name: input.name, company: input.company, email: input.email, whatsapp: input.whatsapp,
          siteUrl: mineUrl.hostname, competitorUrl: rivalUrl.hostname, scores, utm,
        })
      : Promise.resolve(),
  ])

  if (!email.ok) {
    return NextResponse.json(
      { error: 'Não conseguimos enviar o e-mail agora. Tente novamente em instantes.' },
      { status: 502 },
    )
  }
  return NextResponse.json({ ok: true })
}
