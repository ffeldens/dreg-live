import { beforeEach, describe, expect, it, vi } from 'vitest'

// Fluxo ponta a ponta local: webhook de assinatura -> job -> pipeline (LLM sintetico) -> e-mail do Monitor
// -> re-medicao mensal pelo cron -> comparador com 2 rodadas -> e-mail com alerta de ultrapassagem.
vi.mock('server-only', () => ({}))
vi.mock('../premium/site-text', () => ({
  fetchBrief: async (host: string) => ({ host, ok: true, title: `${host} titulo`, meta: 'desc', siteName: '', headings: [], text: 'texto' }),
}))
vi.mock('../analyze', async (orig) => {
  const real = (await orig()) as typeof import('../analyze')
  return {
    ...real,
    analyzeSite: async (u: URL) => ({
      input: u.hostname, host: u.hostname, reachable: true, https: true, wwwCoherent: true,
      robots: { found: true, crawlers: Object.fromEntries(real.AI_CRAWLERS.map((c) => [c, 'allowed'])) },
      llmsTxt: false, llmsFullTxt: false, sitemap: true,
      home: { title: 'Titulo com tamanho adequado ok', titleLength: 30, metaDescription: 'm', metaDescriptionLength: 100, canonical: 'x', noindex: false, h1Count: 1, jsonLdTypes: [], hasSameAs: false, sameAsCount: 0, wordCount: 400, hasFaqSection: false },
    }),
  }
})
vi.mock('../premium/kick', () => ({ kick: async () => true }))
vi.mock('../premium/pdf-cache', () => ({ getOrCreatePdf: async () => Buffer.from('%PDF-fake'), getCachedPdf: async () => null, deletePdf: async () => {} }))
type Mail = { subject: string; to: unknown; cc?: unknown; html?: string; text?: string; attachments?: unknown[] }
const mails: Mail[] = []
vi.mock('resend', () => ({ Resend: class { emails = { send: async (a: Mail) => { mails.push(a); return { data: { id: `m${mails.length}` }, error: null } } } } }))

import { MemoryStore, getStore, setStoreForTests } from '../premium/store'
import { processJob } from '../premium/pipeline'
import type { JobRow } from '../premium/types'
import { runDueSubscriptions } from './cron'
import { renderEvolution } from './evolution-html'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'
import { handleMonitorEvent } from './webhook'
import { sendMonitorReportEmail } from './email'
import { checkoutSession, ev } from './helpers.test-util'

const DASH = /[\u2013\u2014]/ // travessao e meia-risca: proibidos em texto de UI/e-mail

async function drain(id: string) {
  let r = await processJob(id)
  for (let i = 0; i < 12 && !r.done && r.status !== 'failed'; i++) r = await processJob(id)
  expect(r.status).toBe('done')
  return (await getStore().get(id))!
}
const reportMails = () => mails.filter((m) => /Monitor AEO e GEO|Alerta:/.test(m.subject) && m.html)

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.AEO_MOCK_LLM = '1'
  process.env.RESEND_API_KEY = 'rk'
  process.env.AEO_MONITOR_ENABLED = '1'
  mails.length = 0
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
  resetMonitorMemory()
  setStoreForTests(new MemoryStore())
  setMonitorStoreForTests(new MemoryMonitorStore())
})

describe('Monitor ponta a ponta', () => {
  it('assina, mede, re-mede no mes seguinte e alerta quando o concorrente passa o cliente', async () => {
    // 1. webhook de assinatura simulado -> assinatura + job da primeira medicao
    const out = await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    const sub = (await getMonitorStore().getByStripeId('sub_1'))!

    // 2. pipeline roda o job e entrega o e-mail do Monitor (nao o do relatorio avulso)
    const job1 = await drain(out.jobId!)
    expect(job1.report).toBeTruthy()
    const first = reportMails()
    expect(first).toHaveLength(1)
    expect(first[0]!.subject).toMatch(/^Monitor AEO e GEO: seu relatório de /)
    expect(first[0]!.html).toContain('primeira medição do Monitor')
    expect(first[0]!.html).toContain(`/aeo-geo/m/${sub.token}`)
    expect(first[0]!.html).toContain(`/aeo-geo/m/${sub.token}/portal`)
    expect(first[0]!.html).not.toContain('Alerta de ultrapassagem')
    expect(first[0]!.attachments).toHaveLength(1)
    expect(first[0]!.cc).toEqual(['felipe@feldens.com'])

    // 3. rodada anterior fabricada: cliente lidera com folga
    const lead = structuredClone(job1.report!)
    lead.generatedAt = '2026-12-11T12:00:00.000Z'
    lead.overall = lead.overall.map((r) => (r.key === 'client' ? { ...r, sharePct: 60, presencePct: 70 } : { ...r, sharePct: 20, presencePct: 25 }))
    await getStore().update(job1.id, { report: lead })

    // 4. cron mensal (31 dias depois): cria a rodada 2, que roda o pipeline inteiro
    const later = new Date(Date.now() + 31 * 86_400_000)
    const cron = await runDueSubscriptions(later)
    expect(cron.started).toHaveLength(1)
    const job2 = await drain(cron.started[0]!.jobId)
    expect(reportMails()).toHaveLength(2)
    expect((await getMonitorStore().getById(sub.id))!.last_job_id).toBe(job2.id)

    // 5. rodada 2 com o primeiro concorrente na frente: reenvia o e-mail e confere o alerta em destaque
    const rival = job2.report!.overall.find((r) => r.key === 'c1')!
    const flipped = structuredClone(job2.report!)
    flipped.overall = flipped.overall.map((r) =>
      r.key === 'client' ? { ...r, sharePct: 25, presencePct: 30 } : r.key === 'c1' ? { ...r, sharePct: 55, presencePct: 60 } : { ...r, sharePct: 20, presencePct: 25 },
    )
    await getStore().update(job2.id, { report: flipped })
    const withAlert = (await getStore().get(job2.id))!
    mails.length = 0
    const sent = await sendMonitorReportEmail(withAlert as JobRow)
    expect(sent).toMatchObject({ ok: true, alert: true })
    const mail = mails[0]!
    expect(mail.subject).toBe(`Alerta: ${rival.label} passou a Acme nas respostas das IAs`)
    expect(mail.html).toContain('Alerta de ultrapassagem')
    expect(mail.html).toContain('tinha 60% das citações')
    expect(mail.html).toContain('Agora são 25% contra 55%')
    expect(mail.html!.indexOf('Alerta de ultrapassagem')).toBeLessThan(mail.html!.indexOf('Resumo para o decisor'))
    expect(mail.text).toMatch(/ALERTA: .* passou a Acme/)
    expect(mail.html).toContain('subiu 35 pontos')

    // 6. pagina de evolucao reflete as duas rodadas
    const rounds = await getStore().listRounds(sub.id)
    expect(rounds).toHaveLength(2)
    const page = renderEvolution((await getMonitorStore().getById(sub.id))!, rounds, { portalHref: 'https://x/portal' })
    expect(page).toContain('Alerta de ultrapassagem')
    expect(page).toContain('<polyline')
    expect(page).toContain(`/aeo-geo/r/${job1.report_token}`)
    expect(page).toContain(`/aeo-geo/r/${job2.report_token}`)

    if (process.env.DUMP_MONITOR) {
      const { writeFileSync } = await import('node:fs')
      writeFileSync(`${process.env.DUMP_MONITOR}/email-alerta.html`, mail.html!)
      writeFileSync(`${process.env.DUMP_MONITOR}/evolucao.html`, page)
    }

    // zero travessao em tudo que o cliente le
    for (const text of [mail.html!, mail.text!, mail.subject, first[0]!.html!, page]) expect(text).not.toMatch(DASH)
  })

  it('assinatura cancelada: o cron nao cria mais rodada', async () => {
    await handleMonitorEvent(ev('checkout.session.completed', checkoutSession()))
    await handleMonitorEvent(ev('customer.subscription.deleted', { id: 'sub_1', status: 'canceled', customer: 'cus_1', ended_at: 1_790_000_000 }))
    const cron = await runDueSubscriptions(new Date(Date.now() + 90 * 86_400_000))
    expect(cron.due).toBe(0)
    expect(await getStore().list(10)).toHaveLength(1)
  })
})
