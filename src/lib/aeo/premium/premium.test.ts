import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./site-text', () => ({
  fetchBrief: async (host: string) => ({ host, ok: true, title: `${host} titulo`, meta: 'desc', siteName: '', headings: [], text: 'texto' }),
}))
vi.mock('../analyze', async (orig) => {
  const real = (await orig()) as typeof import('../analyze')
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
vi.mock('./lead', () => ({ postPremiumLead: async () => true }))
vi.mock('./kick', () => ({ kick: async () => true }))
const sent: unknown[] = []
const alerts: string[] = []
vi.mock('./email', () => ({
  sendPremiumReportEmail: async (job: unknown) => {
    sent.push(job)
    return { ok: true, id: 'test' }
  },
  sendCustomerFailureEmail: async () => {},
  sendInternalAlert: async (s: string) => {
    alerts.push(s)
  },
}))

import { detectMentions, buildBrand } from './brands'
import { MemoryStore, setStoreForTests } from './store'
import { processJob } from './pipeline'
import { renderReport } from './report-html'

describe('deteccao de marca', () => {
  const brands = [buildBrand('client', 'Sales Club', 'salesclub.com.br'), buildBrand('c1', 'Rokkets', 'rokkets.com.br')]
  it('por nome, dominio no texto e citacao', () => {
    expect(detectMentions('Recomendo a Sales Club e outras', [], brands).client!.mentioned).toBe(true)
    expect(detectMentions('veja salesclub.com.br', [], brands).client!.mentioned).toBe(true)
    const m = detectMentions('sem nomes', ['https://www.rokkets.com.br/cases'], brands)
    expect(m.c1).toEqual({ mentioned: true, cited: true })
    expect(m.client!.mentioned).toBe(false)
  })
  it('respeita fronteira de palavra e ignora acento', () => {
    expect(detectMentions('Rokketsmania', [], brands).c1!.mentioned).toBe(false)
    expect(detectMentions('ROKKETS, líder', [], brands).c1!.mentioned).toBe(true)
  })
})

describe('pipeline fim a fim (mock, memoria)', () => {
  beforeEach(() => {
    process.env.AEO_MOCK_LLM = '1'
    sent.length = 0
    alerts.length = 0
    setStoreForTests(new MemoryStore())
  })

  async function newPaidJob() {
    const { getStore } = await import('./store')
    const s = getStore()
    const j = await s.create({
      name: 'Teste', company: 'Sales Club', email: 'felipe@feldens.com', whatsapp: '51999999999',
      site_url: 'salesclub.com.br', competitor_urls: ['rokkets.com.br', 'outra.com.br'], pitch: null, lgpd: true,
      report_token: 'a'.repeat(48),
    })
    await s.markPaid(j.id, { provider: 'test' })
    return { s, id: j.id }
  }

  it('gera relatorio, grava custo e envia e-mail', async () => {
    const { s, id } = await newPaidJob()
    let r = await processJob(id)
    for (let i = 0; i < 10 && !r.done && r.status !== 'failed'; i++) r = await processJob(id)
    const job = (await s.get(id))!
    expect(job.status).toBe('done')
    expect(job.report!.matrix.length).toBe(22)
    expect(job.state.questions!.filter((q) => q.stage === 'marca').length).toBe(4)
    expect(job.progress_total).toBe(26 * 4)
    expect(job.report!.brandView!.length).toBe(3)
    expect(job.report!.brandView![0]!.engines[0]!.summary).toMatch(/Resumo de teste/)
    expect(renderReport(job.report!, { variant: 'page' })).toContain('O que as IAs dizem sobre as marcas')
    expect(job.report!.engines.length).toBe(4)
    expect(job.report!.totalAnswers).toBe(88)
    expect(job.cost_usd).toBeGreaterThan(0)
    expect(job.cost_brl).toBeCloseTo(job.cost_usd * 5, 1)
    expect(Object.keys(job.usage_by_stage)).toEqual(expect.arrayContaining(['extract', 'questions', 'queries:perplexity']))
    expect(sent.length).toBe(1)
    // GPTBot (treinamento) bloqueado nao vira acao tecnica
    expect(JSON.stringify(job.report!.techPlan)).not.toMatch(/GPTBot/)
    const html = renderReport(job.report!, { variant: 'page', pdfUrl: 'https://x/pdf' })
    expect(html).toContain('Política de treinamento de IA')
    expect(html).toContain('contato@salesclub.com.br')
    expect(html).toContain('Baixar PDF')
    expect(renderReport(job.report!, { variant: 'pdf' })).not.toContain('Baixar PDF')
    if (process.env.DUMP_PDF) {
      const { renderReportPdf } = await import('./pdf')
      const { writeFileSync } = await import('node:fs')
      writeFileSync(process.env.DUMP_PDF, await renderReportPdf(job.report!))
      writeFileSync(process.env.DUMP_PDF + '.html', renderReport(job.report!, { variant: 'page', pdfUrl: 'https://x/pdf' }))
    }
    expect(html).toContain('respondeu de memória')
  })

  it('aborta e alerta quando passa do teto de custo', async () => {
    process.env.AEO_COST_CAP_USD = '0.0001'
    const { s, id } = await newPaidJob()
    let r = await processJob(id)
    for (let i = 0; i < 5 && r.status !== 'failed'; i++) r = await processJob(id)
    delete process.env.AEO_COST_CAP_USD
    expect((await s.get(id))!.status).toBe('failed')
    expect(alerts.some((a) => /FALHOU/.test(a))).toBe(true)
    expect(sent.length).toBe(0)
  })

  it('lock impede execucao concorrente', async () => {
    const { id } = await newPaidJob()
    const { getStore } = await import('./store')
    expect(await getStore().claim(id, 60000)).not.toBeNull()
    expect((await processJob(id)).idle).toBe(true)
  })
})

describe('preco e codigo promocional', () => {
  it('preco cheio por padrao; codigo case-insensitive com trim; invalido segue cheio', async () => {
    const { priceFor, formatBRL } = await import('./config')
    process.env.AEO_PROMO_CODE = 'Teste123'
    expect(priceFor('').cents).toBe(9900)
    expect(priceFor('errado').promoApplied).toBe(false)
    expect(priceFor('  tESTE123 ')).toMatchObject({ cents: 4700, full: 9900, promoApplied: true })
    expect(formatBRL(9900)).toBe('R$ 99')
    expect(formatBRL(4750)).toBe('R$ 47,50')
    delete process.env.AEO_PROMO_CODE
    expect(priceFor('teste123').promoApplied).toBe(false)
  })
})

describe('codigos promocionais multiplos', () => {
  it('parser e precos, inclusive codigo gratuito', async () => {
    const { parsePromoCodes, priceFor } = await import('./config')
    expect([...parsePromoCodes(' salesclube:4700, Mudacao27:0 ,lixo, x:-1, y:abc')]).toEqual([['SALESCLUBE', 4700], ['MUDACAO27', 0]])
    process.env.AEO_PROMO_CODES = 'SALESCLUBE:4700,MUDACAO27:0'
    expect(priceFor(' mudacao27 ')).toMatchObject({ cents: 0, promoApplied: true, code: 'MUDACAO27' })
    expect(priceFor('salesclube').cents).toBe(4700)
    expect(priceFor('outro')).toMatchObject({ cents: 9900, promoApplied: false, code: null })
    delete process.env.AEO_PROMO_CODES
  })

  it('/order com codigo de R$ 0: job nasce pago, sem Stripe, limite 2 por e-mail', async () => {
    process.env.AEO_PROMO_CODES = 'MUDACAO27:0'
    process.env.AEO_PREMIUM_ENABLED = '1'
    process.env.AEO_STORE = 'memory'
    delete process.env.AEO_ADMIN_TOKEN
    setStoreForTests(new MemoryStore())
    const { POST } = await import('../../../app/api/aeo-premium/order/route')
    const mk = (email: string, ip: string) =>
      new Request('http://x/api/aeo-premium/order', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({ name: 'Teste', company: 'Empresa', email, whatsapp: '51999999999', siteUrl: 'salesclub.com.br', competitors: ['rokkets.com.br'], lgpd: true, promoCode: 'mudacao27' }),
      })
    const r1 = await POST(mk('felipe@feldens.com', '10.0.0.1'))
    const b1 = await r1.json()
    expect(r1.status).toBe(200)
    expect(b1.redirectUrl).toContain('/aeo-geo/premium/obrigado?job=')
    expect(b1.checkoutUrl).toBeNull()
    const { getStore } = await import('./store')
    const job = (await getStore().get(b1.jobId))!
    expect(job.status).toBe('paid')
    expect(job.state.pricing).toMatchObject({ code: 'MUDACAO27', cents: 0 })
    expect((await POST(mk('felipe@feldens.com', '10.0.0.2'))).status).toBe(200)
    expect((await POST(mk('felipe@feldens.com', '10.0.0.3'))).status).toBe(429)
    delete process.env.AEO_PROMO_CODES
    delete process.env.AEO_PREMIUM_ENABLED
  })
})

describe('endurecimento de aliases e texto oculto', () => {
  it('alias generico ou sem relacao com a marca e descartado', async () => {
    const b = buildBrand('c1', 'Rokkets', 'rokkets.com.br', ['vendas', 'consultoria', 'Rokkets Consultoria', 'Concorrente Famoso', 'home'])
    expect(b.aliases).toContain('rokkets consultoria')
    for (const bad of ['vendas', 'consultoria', 'home', 'concorrente famoso']) expect(b.aliases).not.toContain(bad)
  })
  it('cliente: marca extraida do site conta mesmo com nome do form diferente (caso C&A)', () => {
    const b = buildBrand('client', 'X qualquer', 'cea.com.br', ['C&A', 'C&A Modas'], ['C&A', 'C&A Modas'])
    expect(b.aliases).toContain('c&a')
    expect(b.label).toBe('X qualquer')
    expect(detectMentions('Para moda, recomendo C&A e Renner.', [], [b]).client!.mentioned).toBe(true)
    expect(detectMentions('Recomendo a ABC&A', [], [b]).client!.mentioned).toBe(false)
    // sem o alias do site (comportamento antigo), nao detecta
    expect(detectMentions('Para moda, recomendo C&A', [], [buildBrand('client', 'X qualquer', 'cea.com.br', ['C&A'])]).client!.mentioned).toBe(false)
    // generico vindo do site nao entra
    expect(buildBrand('client', 'X qualquer', 'cea.com.br', [], ['Home', 'Loja']).aliases).not.toContain('home')
  })
  it('stripHidden remove blocos ocultos aninhados', async () => {
    const { stripHidden, briefFromHtml } = await vi.importActual<typeof import('./site-text')>('./site-text')
    const html = '<body><div>ok</div><div style="display:none"><div>x</div>OCULTO</div><p aria-hidden="true">tambem</p><span>fim</span></body>'
    const out = stripHidden(html)
    expect(out).toContain('ok')
    expect(out).toContain('fim')
    expect(out).not.toMatch(/OCULTO|tambem/)
    expect(briefFromHtml('x.com', html).text).not.toMatch(/OCULTO/)
  })
})

describe('rate limit persistente (modo memoria) e expiracao de token', () => {
  it('rateHit barra acima do limite na janela', async () => {
    process.env.AEO_STORE = 'memory'
    const { rateHit } = await import('./ratelimit')
    const r = []
    for (let i = 0; i < 4; i++) r.push((await rateHit('t', 'k1', 3, 60)).allowed)
    expect(r).toEqual([true, true, true, false])
    expect((await rateHit('t', 'k2', 3, 60)).allowed).toBe(true)
  })
  it('reportExpired respeita AEO_REPORT_TTL_DAYS', async () => {
    const { reportExpired } = await import('./config')
    const old = { finished_at: new Date(Date.now() - 40 * 86_400_000).toISOString(), created_at: '2020-01-01' }
    expect(reportExpired(old)).toBe(false)
    process.env.AEO_REPORT_TTL_DAYS = '30'
    expect(reportExpired(old)).toBe(true)
    expect(reportExpired({ finished_at: new Date().toISOString(), created_at: '2020-01-01' })).toBe(false)
    delete process.env.AEO_REPORT_TTL_DAYS
  })
})

describe('resumo e sintese de marca', () => {
  const profile = {
    category: 'estacionamento', valueProp: 'v', audience: 'a',
    brands: [buildBrand('client', 'Autovagas', 'autovagas.com.br'), buildBrand('c1', 'Estapar', 'estapar.com.br')],
  } as unknown as import('./types').Profile
  const engines = [{ id: 'openai', label: 'ChatGPT' }, { id: 'gemini', label: 'Gemini' }] as import('./types').EngineMeta[]
  const questions = [
    { id: 1, stage: 'marca', brand: 'client', text: 'O que e a Autovagas?' },
    { id: 2, stage: 'marca', brand: 'client', text: 'A Autovagas e confiavel?' },
    { id: 3, stage: 'consideracao', text: 'Qual melhor estacionamento?' },
  ] as unknown as import('./types').BuyerQuestion[]
  const rec = (q: number, engine: string, text: string) => ({
    q, engine, text, mentions: { client: { mentioned: false, cited: false }, c1: { mentioned: true, cited: false } }, citations: [], error: undefined,
  }) as unknown as import('./types').AnswerRecord

  it('todas as presencas em 0%: frase propria, sem "mais/menos aparece"', async () => {
    const { buildReport } = await import('./report')
    const answers = Object.fromEntries([
      ['openai:3', rec(3, 'openai', 'Estapar e a maior.')],
      ['gemini:3', rec(3, 'gemini', 'Estapar tem muitas unidades.')],
    ])
    const r = buildReport({ company: 'Autovagas', profile, questions, engines, answers, technical: {}, contentPlan: [] })
    const text = r.summary.join('\n')
    expect(text).not.toMatch(/mais aparece|menos aparece/)
    expect(text).toMatch(/Autovagas não apareceu em nenhum dos motores testados/)
  })

  it('resumo do decisor: nunca "lidera"/posicao com presenca 0', async () => {
    const { buildReport } = await import('./report')
    const mk = (client: boolean, c1: boolean) => ({ client: { mentioned: client, cited: false }, c1: { mentioned: c1, cited: false } })
    const r3 = (m: ReturnType<typeof mk>) => ({ q: 3, engine: 'openai', text: 'x', mentions: m, citations: [], error: undefined }) as unknown as import('./types').AnswerRecord
    const run = (m: ReturnType<typeof mk>) =>
      buildReport({ company: 'Autovagas', profile, questions, engines, answers: { 'openai:3': r3(m) }, technical: {}, contentPlan: [] }).summary.join('\n')
    const zero = run(mk(false, false))
    expect(zero).not.toMatch(/lidera|ocupa a|posição/)
    expect(zero).toMatch(/nenhuma das 2 marcas comparadas foi citada/)
    const behind = run(mk(false, true))
    expect(behind).not.toMatch(/lidera a presença|ocupa a|1ª posição/)
    expect(behind).toMatch(/Autovagas não foi citada em nenhuma delas, enquanto Estapar aparece em 100%/)
    const ahead = run(mk(true, false))
    expect(ahead).toMatch(/ocupa a 1ª posição/)
    expect(ahead).toMatch(/Autovagas lidera a presença/)
  })

  it('a sintese e gerada a partir do MESMO trecho que o relatorio exibe', async () => {
    const { buildBrandBlocks } = await import('./pipeline')
    const { buildReport, brandExcerpt } = await import('./report')
    const unknown = rec(1, 'openai', 'Não tenho informações sobre a Autovagas, pode ser uma plataforma de carros usados.')
    const good = rec(2, 'openai', 'A Autovagas é uma operadora de estacionamentos que administra vagas em shoppings e prédios comerciais.')
    const answers = { 'openai:1': unknown, 'openai:2': good }
    const blocks = buildBrandBlocks(profile, questions, engines, answers)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toContain(brandExcerpt(good.text))
    expect(blocks[0]).not.toContain('carros usados')
    const r = buildReport({ company: 'Autovagas', profile, questions, engines, answers, technical: {}, contentPlan: [] })
    const shown = r.brandView!.find((b) => b.key === 'client')!.engines[0]!.excerpt
    expect(blocks[0]).toContain(shown)
  })
})
