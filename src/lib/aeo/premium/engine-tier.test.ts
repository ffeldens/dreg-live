import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import { asTier, enabledEngines, tokenCostUsd } from './llm'
import { MemoryStore, setStoreForTests } from './store'
import { processJob } from './pipeline'

const KEYS = ['OPENAI_API_KEY', 'PERPLEXITY_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY']
const OVERRIDES = [
  'AEO_OPENAI_MODEL', 'AEO_PERPLEXITY_MODEL', 'AEO_ANTHROPIC_MODEL', 'AEO_GEMINI_MODEL', 'AEO_OPENAI_MODEL_ROBUST', 'AEO_PERPLEXITY_MODEL_ROBUST',
  'AEO_ANTHROPIC_MODEL_ROBUST', 'AEO_GEMINI_MODEL_ROBUST', 'AEO_SEARCH_OPENAI', 'AEO_SEARCH_OPENAI_ROBUST', 'AEO_ADMIN_TOKEN', 'AEO_MOCK_LLM', 'AEO_DEFAULT_ENGINE_TIER',
]
const saved: Record<string, string | undefined> = {}
beforeEach(() => {
  for (const k of [...KEYS, ...OVERRIDES]) { saved[k] = process.env[k]; delete process.env[k] }
  for (const k of KEYS) process.env[k] = 'k'
})
afterEach(() => {
  for (const k of [...KEYS, ...OVERRIDES]) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] }
})

const brief = (e: ReturnType<typeof enabledEngines>) => Object.fromEntries(e.map((x) => [x.id, [x.model, x.search]]))

describe('tier de motores: modelos', () => {
  it('economic e o padrao e mantem os modelos e a busca historicos', () => {
    const expected = { chatgpt: ['gpt-4.1-mini', false], perplexity: ['sonar', true], claude: ['claude-haiku-5-5', false], gemini: ['gemini-3.5-flash-lite', true] }
    expect(brief(enabledEngines())).toEqual(expected)
    expect(brief(enabledEngines('economic'))).toEqual(expected)
    expect(enabledEngines()).toEqual(enabledEngines('economic'))
  })

  it('robust usa gpt-4.1 com busca web, sonar-pro, claude-sonnet-5-5 e gemini pro', () => {
    expect(brief(enabledEngines('robust'))).toEqual({
      chatgpt: ['gpt-4.1', true], perplexity: ['sonar-pro', true], claude: ['claude-sonnet-5-5', false], gemini: ['gemini-pro-latest', true],
    })
  })

  it('os 4 IDs robustos e a busca do ChatGPT sao configuraveis por env; economic nao e afetado', () => {
    process.env.AEO_OPENAI_MODEL_ROBUST = 'gpt-x'
    process.env.AEO_PERPLEXITY_MODEL_ROBUST = 'sonar-x'
    process.env.AEO_ANTHROPIC_MODEL_ROBUST = 'claude-x'
    process.env.AEO_GEMINI_MODEL_ROBUST = 'gemini-x'
    process.env.AEO_SEARCH_OPENAI_ROBUST = '0'
    expect(brief(enabledEngines('robust'))).toEqual({ chatgpt: ['gpt-x', false], perplexity: ['sonar-x', true], claude: ['claude-x', false], gemini: ['gemini-x', true] })
    expect(brief(enabledEngines())).toMatchObject({ chatgpt: ['gpt-4.1-mini', false], claude: ['claude-haiku-5-5', false] })
  })

  it('so motores com key entram, nos dois tiers', () => {
    delete process.env.GEMINI_API_KEY
    expect(enabledEngines('robust').map((e) => e.id)).toEqual(['chatgpt', 'perplexity', 'claude'])
  })

  it('asTier: so "robust" liga o tier; qualquer outra coisa e economic', () => {
    expect(asTier('robust')).toBe('robust')
    for (const v of [undefined, null, '', 'economic', 'ROBUST', 1]) expect(asTier(v)).toBe('economic')
  })

  it('tabela de custo: gpt-4.1 a US$ 2/8, sonar-pro e sonnet 3/15, mini inalterado', () => {
    expect(tokenCostUsd('gpt-4.1', 1e6, 1e6)).toBeCloseTo(10, 6)
    expect(tokenCostUsd('gpt-4.1-mini', 1e6, 1e6)).toBeCloseTo(2, 6)
    expect(tokenCostUsd('sonar-pro', 1e6, 1e6)).toBeCloseTo(18, 6)
    expect(tokenCostUsd('claude-sonnet-5-5', 1e6, 1e6)).toBeCloseTo(18, 6)
    expect(tokenCostUsd('claude-haiku-5-5', 1e6, 1e6)).toBeCloseTo(0.6, 6)
  })
})

describe('tier de motores: pipeline e custo (mock, memoria)', () => {
  beforeEach(() => {
    process.env.AEO_MOCK_LLM = '1'
    setStoreForTests(new MemoryStore())
  })

  async function run(tier?: 'economic' | 'robust') {
    const { getStore } = await import('./store')
    const s = getStore()
    const j = await s.create({
      name: 'Teste', company: 'Acme', email: 'teste@acme.com.br', whatsapp: null, site_url: 'acme.com.br',
      competitor_urls: ['rival.com.br'], pitch: null, lgpd: false, report_token: 'a'.repeat(48),
    })
    if (tier) await s.update(j.id, { state: { answers: {}, engineTier: tier } })
    await s.markPaid(j.id, { provider: 'test' })
    let r = await processJob(j.id)
    for (let i = 0; i < 12 && !r.done && r.status !== 'failed'; i++) r = await processJob(j.id)
    return (await s.get(j.id))!
  }

  it('job sem engineTier roda economic; job robust grava os modelos robustos no estado e no relatorio', async () => {
    const eco = await run()
    expect(eco.status).toBe('done')
    expect(eco.state.engineTier).toBeUndefined()
    expect(eco.state.engines!.map((e) => e.model)).toEqual(['gpt-4.1-mini', 'sonar', 'claude-haiku-5-5', 'gemini-3.5-flash-lite'])

    const rob = await run('robust')
    expect(rob.status).toBe('done')
    expect(rob.state.engineTier).toBe('robust')
    expect(rob.state.engines!.map((e) => e.model)).toEqual(['gpt-4.1', 'sonar-pro', 'claude-sonnet-5-5', 'gemini-pro-latest'])
    expect(rob.state.engines!.find((e) => e.id === 'chatgpt')!.search).toBe(true)
    expect(rob.report!.engines.map((e) => e.model)).toEqual(['gpt-4.1', 'sonar-pro', 'claude-sonnet-5-5', 'gemini-pro-latest'])
  })

  it('custo registrado por tier: mesmas chamadas, robust custa mais e fica em cost_usd/tokens/usage_by_stage', async () => {
    const eco = await run('economic')
    const rob = await run('robust')
    for (const j of [eco, rob]) {
      expect(j.cost_usd).toBeGreaterThan(0)
      expect(j.tokens_in).toBeGreaterThan(0)
      expect(Object.keys(j.usage_by_stage)).toEqual(expect.arrayContaining(['queries:chatgpt', 'queries:claude', 'queries:gemini', 'queries:perplexity']))
    }
    expect(rob.tokens_in).toBe(eco.tokens_in) // mock: mesmas fichas
    expect(rob.usage_by_stage['queries:chatgpt']!.usd).toBeGreaterThan(eco.usage_by_stage['queries:chatgpt']!.usd)
    expect(rob.usage_by_stage['queries:claude']!.usd).toBeGreaterThan(eco.usage_by_stage['queries:claude']!.usd)
    expect(rob.cost_usd).toBeGreaterThan(eco.cost_usd)
    expect(rob.cost_brl).toBeGreaterThan(eco.cost_brl)
  })
})

describe('tier de motores: admin', () => {
  const post = async (body: Record<string, unknown>, auth = 'Bearer admin-tok') => {
    const { POST } = await import('../../../app/api/aeo-premium/admin/route')
    return POST(new Request('http://x/admin', { method: 'POST', headers: { authorization: auth }, body: JSON.stringify(body) }))
  }
  const get = async (qs: string) => {
    const { GET } = await import('../../../app/api/aeo-premium/admin/route')
    return GET(new Request(`http://x/admin?${qs}`, { headers: { authorization: 'Bearer admin-tok' } }))
  }
  const base = { action: 'create', name: 'Sonda', company: 'Acme', email: 'sonda@acme.com.br', siteUrl: 'acme.com.br', competitors: ['rival.com.br'] }

  beforeEach(() => {
    process.env.AEO_ADMIN_TOKEN = 'admin-tok'
    process.env.AEO_MOCK_LLM = '1'
    setStoreForTests(new MemoryStore())
  })

  it('create aceita engineTier, nasce pago, sem lead, e o GET do job mostra o tier', async () => {
    const res = await post({ ...base, engineTier: 'robust' })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { jobId: string; engineTier: string; kicked: boolean }
    expect(body.engineTier).toBe('robust')
    const { getStore } = await import('./store')
    const job = (await getStore().get(body.jobId))!
    expect(job.status).toBe('paid')
    expect((job.payment_ref as { provider: string }).provider).toBe('admin')
    expect(job.state.engineTier).toBe('robust')
    const info = (await (await get(`job=${body.jobId}`)).json()) as { engineTier: string }
    expect(info.engineTier).toBe('robust')
  })

  it('create sem engineTier = economic; tier invalido = 400; sem token = 401', async () => {
    const ok = (await (await post(base)).json()) as { jobId: string; engineTier: string }
    expect(ok.engineTier).toBe('economic')
    expect((await post({ ...base, engineTier: 'ultra' })).status).toBe(400)
    expect((await post(base, 'Bearer errado')).status).toBe(401)
  })

  it('health aceita ?tier=robust e devolve os modelos robustos (sem keys = nao configurado)', async () => {
    for (const k of KEYS) delete process.env[k]
    const j = (await (await get('health=1&tier=robust')).json()) as { engines: { engine: string; model: string }[] }
    expect(Object.fromEntries(j.engines.map((e) => [e.engine, e.model]))).toEqual({
      chatgpt: 'gpt-4.1', perplexity: 'sonar-pro', claude: 'claude-sonnet-5-5', gemini: 'gemini-pro-latest',
    })
  })
})
