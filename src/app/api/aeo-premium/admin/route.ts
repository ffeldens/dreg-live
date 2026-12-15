import { NextResponse } from 'next/server'
import { z } from 'zod'
import { asBrand } from '@/lib/aeo/brand-db'
import { getMonitorStore } from '@/lib/aeo/monitor/store'
import { buildDashboard, buildMonitorDashboard } from '@/lib/aeo/premium/dashboard'
import { activateJob } from '@/lib/aeo/premium/activate'
import { isAdmin } from '@/lib/aeo/premium/auth'
import { sendPremiumReportEmail } from '@/lib/aeo/premium/email'
import { asTier, defaultEngineTier, healthCheck } from '@/lib/aeo/premium/llm'
import { deletePdf } from '@/lib/aeo/premium/pdf-cache'
import { kick } from '@/lib/aeo/premium/kick'
import { processJob } from '@/lib/aeo/premium/pipeline'
import { getStore, newToken } from '@/lib/aeo/premium/store'
import { normalizeSiteInput, UnsafeUrlError } from '@/lib/aeo/url-safety'

export const runtime = 'nodejs'
export const maxDuration = 60

const unauthorized = () => NextResponse.json({ error: 'não autorizado' }, { status: 401 })

/** Lista os jobs recentes com progresso e custo (sem o estado pesado). */
export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized()
  const url = new URL(req.url)
  const id = url.searchParams.get('job')
  // ?health=1: testa cada API key com uma chamada minima (custo de centavos), sem criar job.
  if (url.searchParams.get('health') === '1') {
    // ?tier=robust testa os IDs do tier robusto (AEO_*_MODEL_ROBUST); padrao: economic.
    const engines = await healthCheck(asTier(url.searchParams.get('tier')))
    const stripe = !!(process.env.STRIPE_SECRET_KEY || '').trim()
    return NextResponse.json({ ok: engines.filter((e) => e.configured).every((e) => e.ok), engines, stripeConfigured: stripe })
  }
  const store = getStore()
  // ?dashboard=1: agregados do painel /aeo-geo/admin em uma chamada (so leitura, sem custo de API).
  if (url.searchParams.get('dashboard') === '1') {
    const now = new Date()
    // ?brand=salesclub|vejaia filtra o painel por marca; ausente = todas (rotulado no painel). Linhas antigas = salesclub.
    const bq = url.searchParams.get('brand')
    const scope: 'all' | 'salesclub' | 'vejaia' = bq === 'salesclub' || bq === 'vejaia' ? bq : 'all'
    const [allRows, leads] = await Promise.all([
      store.statsRows(),
      store.leadStats(new Date(now.getTime() - 32 * 86_400_000).toISOString(), scope === 'all' ? undefined : scope),
    ])
    const rows = scope === 'all' ? allRows : allRows.filter((r) => asBrand(r.brand) === scope)
    const byBrand = { salesclub: { jobs: 0, done: 0 }, vejaia: { jobs: 0, done: 0 } }
    for (const r of allRows) {
      const b = byBrand[asBrand(r.brand)]
      b.jobs++
      if (r.status === 'done') b.done++
    }
    // Tabela do Monitor ausente (migration 0008 nao rodou) nao derruba o painel do premium.
    const monitor = await getMonitorStore()
      .list()
      .then((subs) => buildMonitorDashboard(scope === 'all' ? subs : subs.filter((s) => asBrand(s.brand) === scope), rows, now))
      .catch(() => null)
    return NextResponse.json({
      ...buildDashboard(rows, leads.dates, now, leads.total),
      scope,
      byBrand,
      monitor,
      anthropicAdminKeyConfigured: !!(process.env.ANTHROPIC_ADMIN_KEY || '').trim(),
    }, { headers: { 'Cache-Control': 'no-store' } })
  }
  if (id) {
    const j = await store.get(id)
    if (!j) return NextResponse.json({ error: 'job não encontrado' }, { status: 404 })
    const { state: _s, report, ...rest } = j
    return NextResponse.json({ ...rest, hasReport: !!report, pricing: _s?.pricing ?? null, engineTier: asTier(_s?.engineTier) })
  }
  return NextResponse.json({ jobs: await store.list(30) })
}

// Cria um job ja pago, so por esta rota admin (nunca na UI publica): sonda comparativa, caso de teste, cortesia interna.
// Nao posta lead no site do Sales Club. O relatorio e enviado ao e-mail informado.
const createSchema = z.object({
  action: z.literal('create'),
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  siteUrl: z.string().trim().min(3).max(300),
  competitors: z.array(z.string().trim().max(300)).min(1).max(3),
  pitch: z.string().trim().max(400).optional(),
  engineTier: z.enum(['economic', 'robust']).optional(), // ausente = AEO_DEFAULT_ENGINE_TIER (padrao economic); explicito sempre vence
  // Perguntas fixas (medicao recorrente): pulam a geracao por IA e entram exatamente como dadas. 5 a 30, ate 300 caracteres cada.
  // Item: texto ou {text, stage} (stage: descoberta|consideracao|comparacao|decisao; padrao descoberta).
  questions: z
    .array(
      z.union([
        z.string().trim().min(10, 'Cada pergunta fixa precisa ter ao menos 10 caracteres.').max(300, 'Cada pergunta fixa pode ter no máximo 300 caracteres.'),
        z.object({
          text: z.string().trim().min(10, 'Cada pergunta fixa precisa ter ao menos 10 caracteres.').max(300, 'Cada pergunta fixa pode ter no máximo 300 caracteres.'),
          stage: z.enum(['descoberta', 'consideracao', 'comparacao', 'decisao']).optional(),
        }),
      ]),
    )
    .min(5, 'Perguntas fixas: informe de 5 a 30 perguntas.')
    .max(30, 'Perguntas fixas: informe de 5 a 30 perguntas.')
    .optional(),
})

async function createAdminJob(input: z.infer<typeof createSchema>) {
  let site: string
  const rivals: string[] = []
  try {
    site = normalizeSiteInput(input.siteUrl).hostname
    for (const c of input.competitors.filter(Boolean)) {
      const h = normalizeSiteInput(c).hostname
      if (h !== site && !rivals.includes(h)) rivals.push(h)
    }
  } catch (err) {
    return NextResponse.json({ error: `Confira as URLs: ${err instanceof UnsafeUrlError ? err.message : 'URL inválida.'}` }, { status: 400 })
  }
  if (!rivals.length) return NextResponse.json({ error: 'Informe pelo menos 1 concorrente diferente do site.' }, { status: 400 })
  const store = getStore()
  const job = await store.create({
    name: input.name, company: input.company, email: input.email.toLowerCase(), whatsapp: null, site_url: site,
    competitor_urls: rivals, pitch: input.pitch || null, lgpd: false, report_token: newToken(),
  })
  const engineTier = input.engineTier ?? defaultEngineTier()
  const fixedQuestions = input.questions?.map((q) => (typeof q === 'string' ? { text: q } : q))
  await store.update(job.id, { state: { answers: {}, engineTier, ...(fixedQuestions ? { fixedQuestions } : {}) } })
  const paid = await store.markPaid(job.id, { provider: 'admin', at: new Date().toISOString() })
  if (!paid) return NextResponse.json({ error: 'não foi possível ativar o job' }, { status: 500 })
  return NextResponse.json({ ok: true, jobId: job.id, engineTier, fixedQuestions: input.questions?.length ?? 0, kicked: await kick(job.id), reportPath: `/aeo-geo/r/${job.report_token}` })
}

const actionSchema = z.object({
  action: z.enum(['mark_paid', 'run', 'resend', 'retry', 'reprocess', 'revoke_token']),
  jobId: z.string().uuid(),
  // so para reprocess: de onde refazer. 'technical' relê os sites; 'report' so remonta o relatório (sem refazer fetch nem consultar as IAs).
  stage: z.enum(['technical', 'report']).optional(),
})

/**
 * mark_paid: marca como pago (webhook falhou) e dispara; run: dispara/continua a fila (?wait=1 roda inline);
 * resend: reenvia o e-mail do relatório; retry: reabre job failed; reprocess: refaz um job done/paid a partir de
 * stage (technical|report, padrão technical) preservando respostas das IAs e e-mail já enviado; revoke_token: troca o token do link do relatório.
 */
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized()
  const raw = await req.json().catch(() => null)
  if ((raw as { action?: unknown } | null)?.action === 'create') {
    const c = createSchema.safeParse(raw)
    if (!c.success) return NextResponse.json({ error: c.error.issues[0]?.message ?? 'dados inválidos' }, { status: 400 })
    return createAdminJob(c.data)
  }
  const parsed = actionSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ error: 'use {action, jobId}' }, { status: 400 })
  const { action, jobId, stage } = parsed.data
  const store = getStore()
  const job = await store.get(jobId)
  if (!job) return NextResponse.json({ error: 'job não encontrado' }, { status: 404 })

  switch (action) {
    case 'mark_paid': {
      const r = await activateJob(jobId, { provider: 'admin', at: new Date().toISOString() })
      return NextResponse.json({ ok: !!r, status: r ? 'paid' : job.status })
    }
    case 'run': {
      if (new URL(req.url).searchParams.get('wait') === '1') return NextResponse.json(await processJob(jobId))
      return NextResponse.json({ kicked: await kick(jobId) })
    }
    case 'resend': {
      if (!job.report) return NextResponse.json({ error: 'job sem relatório' }, { status: 409 })
      const r = await sendPremiumReportEmail(job)
      return NextResponse.json(r, { status: r.ok ? 200 : 502 })
    }
    case 'revoke_token': {
      // Invalida o link antigo (pagina e PDF) trocando o token; o novo vai na resposta e no proximo resend.
      const report_token = newToken()
      await store.update(jobId, { report_token })
      await deletePdf(jobId)
      return NextResponse.json({ ok: true, report_token, url: `/aeo-geo/r/${report_token}` })
    }
    case 'reprocess': {
      if (!job.paid_at) return NextResponse.json({ error: 'job não pago' }, { status: 409 })
      if (job.status !== 'done' && job.status !== 'paid') {
        return NextResponse.json({ error: `reprocess só vale para job done/paid (atual: ${job.status}); use retry para failed` }, { status: 409 })
      }
      const to = stage ?? 'technical'
      await deletePdf(jobId)
      // email_sent_at/email_id ficam intactos: o deliver nao reenvia (resend ja existe para isso).
      await store.update(jobId, { stage: to, status: 'paid', attempts: 0, error: null, locked_until: null, finished_at: null })
      return NextResponse.json({ ok: true, stage: to, kicked: await kick(jobId) })
    }
    case 'retry': {
      if (!job.paid_at) return NextResponse.json({ error: 'job não pago' }, { status: 409 })
      await deletePdf(jobId)
      await store.update(jobId, { status: 'paid', attempts: 0, error: null, locked_until: null, finished_at: null })
      return NextResponse.json({ kicked: await kick(jobId) })
    }
  }
}
