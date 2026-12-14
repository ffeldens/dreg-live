import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// Regressao de marca: com BRAND ausente (padrao salesclub) toda saida de AEO/GEO precisa ficar
// identica a de antes do modulo de marca. Os snapshots foram gerados ANTES do refator.
vi.mock('server-only', () => ({}))
vi.mock('./premium/site-text', () => ({
  fetchBrief: async (host: string) => ({ host, ok: true, title: `${host} titulo`, meta: 'desc', siteName: '', headings: [], text: 'texto' }),
}))
vi.mock('./analyze', async (orig) => {
  const real = (await orig()) as typeof import('./analyze')
  return {
    ...real,
    analyzeSite: async (u: URL) => ({
      input: u.hostname, host: u.hostname, reachable: true, https: true, wwwCoherent: true,
      robots: { found: true, crawlers: Object.fromEntries(real.AI_CRAWLERS.map((c) => [c, c === 'GPTBot' ? 'blocked' : 'allowed'])) },
      llmsTxt: false, llmsFullTxt: false, sitemap: true,
      home: { title: 'Titulo com tamanho adequado ok', titleLength: 30, metaDescription: 'm', metaDescriptionLength: 100, canonical: 'x', noindex: false, h1Count: 1, jsonLdTypes: [], hasSameAs: false, sameAsCount: 0, wordCount: 400, hasFaqSection: false },
    }),
  }
})
vi.mock('./premium/lead', () => ({ postPremiumLead: async () => true }))
vi.mock('./premium/kick', () => ({ kick: async () => true }))
vi.mock('./premium/email', () => ({ sendPremiumReportEmail: async () => ({ ok: true }), sendCustomerFailureEmail: async () => {}, sendInternalAlert: async () => {} }))

const mails: Array<Record<string, unknown>> = []
vi.mock('resend', () => ({
  Resend: class { emails = { send: async (a: Record<string, unknown>) => { mails.push(a); return { data: { id: 'm1' }, error: null } } } },
}))

import { analyzeSite } from './analyze'
import { buildAeoHtml, buildAeoText, sendAeoEmail } from './email-aeo'
import { scoreSite } from './scoring'
import { renderReport, renderReportText } from './premium/report-html'
import { MemoryStore, setStoreForTests } from './premium/store'
import { processJob } from './premium/pipeline'
import { renderEvolution } from './monitor/evolution-html'
import { renderMonitorPreface, renderMonitorText } from './monitor/email-html'
import { compareRounds } from './monitor/compare'
import { round } from './monitor/helpers.test-util'
import { GET as llms } from '@/app/llms.txt/route'
import { GET as reportPage } from '@/app/aeo-geo/r/[token]/route'
import { GET as evolutionPage } from '@/app/aeo-geo/m/[token]/route'
import type { ReportData } from './premium/types'
import type { RoundRow, SubscriptionRow } from './monitor/types'

const T0 = new Date('2026-12-14T15:00:00Z')

let report: ReportData
beforeAll(async () => {
  process.env.AEO_MOCK_LLM = '1'
  process.env.AEO_PREMIUM_ENABLED = '1'
  process.env.AEO_MONITOR_ENABLED = '1'
  process.env.AEO_STORE = 'memory'
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(T0)
  setStoreForTests(new MemoryStore())
  const { getStore } = await import('./premium/store')
  const s = getStore()
  const j = await s.create({
    name: 'Teste', company: 'Acme', email: 'teste@acme.com.br', whatsapp: '51999999999',
    site_url: 'acme.com.br', competitor_urls: ['rival.com.br', 'outra.com.br'], pitch: null, lgpd: true, report_token: 'a'.repeat(48),
  })
  await s.markPaid(j.id, { provider: 'test' })
  let r = await processJob(j.id)
  for (let i = 0; i < 10 && !r.done && r.status !== 'failed'; i++) r = await processJob(j.id)
  report = (await s.get(j.id))!.report!
})

const sub: SubscriptionRow = {
  id: 'id1', created_at: '2026-12-11T12:00:00Z', updated_at: '2026-12-11T12:00:00Z', stripe_subscription_id: 'sub_1', stripe_customer_id: 'cus_1', status: 'active',
  name: 'Maria', company: 'Acme', email: 'm@acme.com.br', whatsapp: null, site_url: 'acme.com.br', competitors: ['rival.com.br'], pitch: null, lgpd: true,
  token: 'b'.repeat(48), plan_interval: 'month', price_cents: 19700, next_run_at: '2027-01-11T11:00:00Z', last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null,
}
const rr = (n: number, c: number, r: number): RoundRow => ({
  jobId: `j${n}`, reportToken: String(n).repeat(48).slice(0, 48), createdAt: `2027-0${n}-11T11:00:00Z`, finishedAt: `2027-0${n}-11T11:30:00Z`, status: 'done',
  report: round(`2027-0${n}-11T11:00:00Z`, [['client', 'Acme', 'acme.com.br', c, c], ['c1', 'Rival', 'rival.com.br', r, r]]),
})

async function reports() {
  const [mine, rival] = await Promise.all([analyzeSite(new URL('https://acme.com.br')), analyzeSite(new URL('https://rival.com.br'))])
  return { mine: scoreSite(mine), rival: scoreSite(rival) }
}

describe('saida padrao (salesclub) identica a anterior ao modulo de marca', () => {
  it('e-mail do teste gratis (html, texto, remetente e cc)', async () => {
    const { mine, rival } = await reports()
    const input = { name: 'Maria', company: 'Acme', mine, rival }
    expect(buildAeoHtml(input)).toMatchSnapshot('aeo-email-html')
    expect(buildAeoText(input)).toMatchSnapshot('aeo-email-text')
    process.env.RESEND_API_KEY = 'rk'
    delete process.env.RESEND_FROM
    mails.length = 0
    await sendAeoEmail('maria@acme.com.br', input)
    expect({ from: mails[0]!.from, cc: mails[0]!.cc, subject: mails[0]!.subject }).toMatchSnapshot('aeo-email-envelope')
  })
  it('relatorio premium (email, page, pdf, texto)', () => {
    for (const variant of ['email', 'page', 'pdf'] as const) {
      expect(renderReport(report, { variant, name: 'Maria', reportUrl: 'https://x/r/t', pdfUrl: 'https://x/r/t/pdf' })).toMatchSnapshot(`report-${variant}`)
    }
    expect(renderReportText(report, 'Maria', 'https://x/r/t', 'https://x/r/t/pdf')).toMatchSnapshot('report-text')
  })
  it('monitor (evolucao, preface, texto)', () => {
    expect(renderEvolution(sub, [rr(1, 50, 30), rr(2, 40, 45)], { portalHref: 'https://x/portal' })).toMatchSnapshot('evolution')
    const cmp = compareRounds(rr(1, 50, 30).report, rr(2, 40, 45).report!)
    const pref = { name: 'Maria', company: 'Acme', comparison: cmp, prevDate: '11/01/2027', evolutionUrl: 'https://x/m/t', manageUrl: 'https://x/m/t/portal' }
    expect(renderMonitorPreface(pref)).toMatchSnapshot('monitor-preface')
    expect(renderMonitorText({ ...pref, reportUrl: 'https://x/r/t', pdfUrl: 'https://x/r/t/pdf' })).toMatchSnapshot('monitor-text')
  })
  it('llms.txt e paginas de erro das rotas r/ e m/', async () => {
    expect(await llms().text()).toMatchSnapshot('llms')
    const bad = { params: Promise.resolve({ token: 'zz' }) }
    expect(await (await reportPage(new Request('http://x'), bad)).text()).toMatchSnapshot('r-404')
    expect(await (await evolutionPage(new Request('http://x'), bad)).text()).toMatchSnapshot('m-404')
  })
})

// ---- BRAND=vejaia: identidade do kit, sem vazamento da marca antiga (guarda anti-vazamento do plano, F2 passo 4)
describe('BRAND=vejaia', () => {
  const OLD_BRAND = process.env.BRAND
  beforeAll(() => { process.env.BRAND = 'vejaia' })
  afterAll(() => { if (OLD_BRAND === undefined) delete process.env.BRAND; else process.env.BRAND = OLD_BRAND })

  /** Permitidos: bloco de parceria, "parceiro da Veja-IA" no CTA de execucao, link/URL do Sales Club (parceiro). */
  const stripAllowed = (s: string) =>
    s
      .replace(/uma solução MudAção \+ Sales Club/g, '')
      .replace(/Sales Club, parceiro da Veja-IA/g, '')
      .replace(/Conheça o Sales Club em salesclub\.com\.br/g, '')
      .replace(/https:\/\/salesclub\.com\.br(\/servicos\/diagnostico-comercial)?/g, '')
      .replace(/\bSales Club\b|salesclub/g, (m) => `<<${m}>>`)
  const OLD_COLORS = /#AF0002|#FA0100|#0C0C0C|#121316|#1F2124|#350001|#6AD1D2/i
  const NO_DASH = /[\u2013\u2014]/

  it('e-mail do teste gratis: cores do kit, sem Sales Club alem do CTA e da parceria', async () => {
    const { mine, rival } = await reports()
    const input = { name: 'Maria', company: 'Acme', mine, rival }
    const html = buildAeoHtml(input)
    const text = buildAeoText(input)
    for (const out of [html, text]) {
      expect(stripAllowed(out)).not.toContain('<<')
      expect(out).not.toMatch(OLD_COLORS)
      expect(out).not.toMatch(NO_DASH)
    }
    expect(html).toContain('#141329') // noite
    expect(html).toContain('#6338DF') // violeta
    expect(html).toContain('/brand/vejaia/logo-monocromatico-branco.png')
    expect(html).toContain('do Sales Club, parceiro da Veja-IA')
    expect(html).toContain('uma solução MudAção + Sales Club')
    process.env.RESEND_API_KEY = 'rk'
    delete process.env.RESEND_FROM
    mails.length = 0
    await sendAeoEmail('maria@acme.com.br', input)
    expect(mails[0]!.from).toBe('Veja-IA <diagnostico@mudacao.com.br>')
  })

  it('relatorio premium (email, page, pdf, texto): CNPJ e razao social da MudAcao, logo e parceria', () => {
    for (const variant of ['email', 'page', 'pdf'] as const) {
      const html = renderReport(report, { variant, name: 'Maria', reportUrl: 'https://x/r/t', pdfUrl: 'https://x/r/t/pdf' })
      expect(stripAllowed(html)).not.toContain('<<')
      expect(html).not.toMatch(OLD_COLORS)
      expect(html).not.toContain('42.839.048/0001-38') // CNPJ do Sales Club
      expect(html).not.toContain('Verbo Divino')
      expect(html).toContain('MUDACAO CAPACITACAO LTDA')
      expect(html).toContain('CNPJ 61.088.401/0001-30')
      expect(html).toContain('uma solução MudAção + Sales Club')
      expect(html).toContain('logo-monocromatico-branco.png')
      expect(html).not.toContain('instagram.com/salesclub')
    }
    const text = renderReportText(report, 'Maria', 'https://x/r/t', 'https://x/r/t/pdf')
    expect(stripAllowed(text)).not.toContain('<<')
    expect(text).toContain('CNPJ 61.088.401/0001-30')
  })

  it('monitor (evolucao, preface, texto) e llms.txt', async () => {
    const evo = renderEvolution(sub, [rr(1, 50, 30), rr(2, 40, 45)], { portalHref: 'https://x/portal' })
    const cmp = compareRounds(rr(1, 50, 30).report, rr(2, 40, 45).report!)
    const pref = { name: 'Maria', company: 'Acme', comparison: cmp, prevDate: '11/01/2027', evolutionUrl: 'https://x/m/t', manageUrl: 'https://x/m/t/portal' }
    for (const out of [evo, renderMonitorPreface(pref), renderMonitorText({ ...pref, reportUrl: 'https://x/r/t', pdfUrl: 'https://x/r/t/pdf' })]) {
      expect(stripAllowed(out)).not.toContain('<<')
      expect(out).not.toMatch(OLD_COLORS)
    }
    expect(evo).toContain('Veja-IA · Monitor AEO e GEO')
    const llmsTxt = await llms().text()
    expect(llmsTxt).toContain('Diagnóstico AEO e GEO · Veja-IA')
    expect(llmsTxt).toContain('https://vejaia.com.br')
    expect(llmsTxt).not.toContain('contato@salesclub.com.br')
    expect(stripAllowed(llmsTxt)).not.toContain('<<')
  })

  it('paginas de erro das rotas r/ e m/ usam a paleta da Veja-IA', async () => {
    const bad = { params: Promise.resolve({ token: 'zz' }) }
    for (const html of [await (await reportPage(new Request('http://x'), bad)).text(), await (await evolutionPage(new Request('http://x'), bad)).text()]) {
      expect(html).toContain('#141329')
      expect(html).not.toMatch(OLD_COLORS)
    }
  })
})
