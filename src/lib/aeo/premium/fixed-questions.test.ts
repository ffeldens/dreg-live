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
      robots: { found: true, crawlers: Object.fromEntries(real.AI_CRAWLERS.map((c) => [c, 'allowed'])) },
      llmsTxt: false, llmsFullTxt: false, sitemap: true,
      home: { title: 'Titulo com tamanho adequado ok', titleLength: 30, metaDescription: 'm', metaDescriptionLength: 100, canonical: 'x', noindex: false, h1Count: 1, jsonLdTypes: [], hasSameAs: false, sameAsCount: 0, wordCount: 400, hasFaqSection: false },
    }),
  }
})
vi.mock('./lead', () => ({ postPremiumLead: async () => true }))
vi.mock('./kick', () => ({ kick: async () => true }))
vi.mock('./email', () => ({
  sendPremiumReportEmail: async () => ({ ok: true, id: 'test' }),
  sendCustomerFailureEmail: async () => {},
  sendInternalAlert: async () => {},
}))

import { MemoryStore, setStoreForTests } from './store'
import { processJob } from './pipeline'
import { renderReport } from './report-html'

const FIXED = Array.from({ length: 6 }, (_, i) => `Pergunta fixa número ${i + 1} sobre consultoria comercial?`)

beforeEach(() => {
  process.env.AEO_MOCK_LLM = '1'
  process.env.AEO_ADMIN_TOKEN = 'admin-tok'
  setStoreForTests(new MemoryStore())
})

async function run(state?: Record<string, unknown>) {
  const { getStore } = await import('./store')
  const s = getStore()
  const j = await s.create({
    name: 'Teste', company: 'Acme', email: 'teste@acme.com.br', whatsapp: null, site_url: 'acme.com.br',
    competitor_urls: ['rival.com.br'], pitch: null, lgpd: false, report_token: 'a'.repeat(48),
  })
  if (state) await s.update(j.id, { state: { answers: {}, ...state } })
  await s.markPaid(j.id, { provider: 'test' })
  let r = await processJob(j.id)
  for (let i = 0; i < 12 && !r.done && r.status !== 'failed'; i++) r = await processJob(j.id)
  return (await s.get(j.id))!
}

describe('perguntas fixas: pipeline', () => {
  it('usa exatamente as fornecidas (ordem e texto), sem gerar nem cobrar a etapa questions', async () => {
    const job = await run({ fixedQuestions: FIXED.map((text) => ({ text })) })
    expect(job.status).toBe('done')
    const buyer = job.state.questions!.filter((q) => q.stage !== 'marca')
    expect(buyer.map((q) => q.text)).toEqual(FIXED)
    expect(buyer.map((q) => q.id)).toEqual([1, 2, 3, 4, 5, 6])
    expect(job.report!.matrix.map((m) => m.text)).toEqual(FIXED)
    expect(job.usage_by_stage.questions).toBeUndefined()
    expect(job.report!.questionsFixed).toBe(true)
    expect(renderReport(job.report!, { variant: 'page' })).toContain('definidas previamente para a medição recorrente')
  })

  it('stage informado e respeitado; ausente vira descoberta', async () => {
    const job = await run({ fixedQuestions: FIXED.map((text, i) => (i === 0 ? { text, stage: 'decisao' } : { text })) })
    expect(job.report!.matrix[0]!.stage).toBe('decisao')
    expect(job.report!.matrix[1]!.stage).toBe('descoberta')
  })

  it('sem o campo: fluxo atual (22 perguntas geradas, etapa questions cobrada, sem nota no relatorio)', async () => {
    const job = await run()
    expect(job.report!.matrix.length).toBe(22)
    expect(job.usage_by_stage.questions).toBeDefined()
    expect(job.report!.questionsFixed).toBeUndefined()
    expect(JSON.stringify(job.report)).not.toContain('questionsFixed')
    expect(renderReport(job.report!, { variant: 'page' })).not.toContain('medição recorrente')
  })
})

describe('perguntas fixas: validacao no admin', () => {
  const post = async (body: Record<string, unknown>) => {
    const { POST } = await import('../../../app/api/aeo-premium/admin/route')
    return POST(new Request('http://x/admin', { method: 'POST', headers: { authorization: 'Bearer admin-tok' }, body: JSON.stringify(body) }))
  }
  const base = { action: 'create', name: 'Sonda', company: 'Acme', email: 'sonda@acme.com.br', siteUrl: 'acme.com.br', competitors: ['rival.com.br'] }
  const many = (n: number) => Array.from({ length: n }, (_, i) => `Pergunta fixa número ${i + 1} sobre consultoria?`)

  it('aceita 5 a 30 e grava no estado junto com engineTier', async () => {
    for (const n of [5, 30]) {
      const res = await post({ ...base, engineTier: 'robust', questions: many(n) })
      expect(res.status).toBe(200)
      const b = (await res.json()) as { jobId: string; fixedQuestions: number }
      expect(b.fixedQuestions).toBe(n)
      const { getStore } = await import('./store')
      const st = (await getStore().get(b.jobId))!.state
      expect(st.engineTier).toBe('robust')
      expect(st.fixedQuestions!.map((q) => q.text)).toEqual(many(n))
    }
  })

  it('rejeita fora dos limites com erro claro', async () => {
    for (const qs of [many(4), many(31), [], [...many(4), 'curta']]) {
      const res = await post({ ...base, questions: qs })
      expect(res.status).toBe(400)
      expect(((await res.json()) as { error: string }).error).toMatch(/Perguntas fixas|pergunta fixa/)
    }
    expect((await post({ ...base, questions: [...many(4), 'x'.repeat(301)] })).status).toBe(400)
  })

  it('sem questions o job nasce sem fixedQuestions', async () => {
    const b = (await (await post(base)).json()) as { jobId: string }
    const { getStore } = await import('./store')
    expect((await getStore().get(b.jobId))!.state.fixedQuestions).toBeUndefined()
  })
})
