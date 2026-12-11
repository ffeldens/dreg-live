import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SiteAnalysis } from './analyze'
import { buildAeoHtml, buildAeoText } from './email-aeo'
import { buildBrand } from './premium/brands'
import type { LlmOut } from './premium/llm'
import { scoreSite } from './scoring'
import { buildTeaserQuestions, runTeaser, scoreAnswer, segmentFromTitle, teaserCopy, type TeaserResult } from './teaser'

const site = (host: string, title: string | null, siteName: string | null = null): SiteAnalysis => ({
  input: host, host, reachable: true, https: true, wwwCoherent: true,
  robots: { found: true, crawlers: {} as never },
  llmsTxt: false, llmsFullTxt: false, sitemap: true,
  home: { title, titleLength: title?.length ?? 0, metaDescription: 'desc', metaDescriptionLength: 4, canonical: 'x', noindex: false, h1Count: 1, jsonLdTypes: [], hasSameAs: false, sameAsCount: 0, wordCount: 300, hasFaqSection: false, siteName },
})

const out = (text: string): LlmOut => ({ text, citations: [], inTok: 100, outTok: 80, extraUsd: 0, model: 'gpt-4.1-mini' })

const ENV = ['AEO_FREE_TEASER', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'AEO_MOCK_LLM', 'AEO_FREE_TEASER_TIMEOUT_MS']
let saved: Record<string, string | undefined>
beforeEach(() => {
  saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]))
  for (const k of ENV) delete process.env[k]
  process.env.OPENAI_API_KEY = 'k1'
  process.env.ANTHROPIC_API_KEY = 'k2'
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
  vi.restoreAllMocks()
})

describe('segmento do title', () => {
  it('pega a parte que nao e a marca', () => {
    expect(segmentFromTitle('Sales Club | Consultoria de vendas B2B', ['Sales Club'])).toBe('consultoria de vendas B2B')
    expect(segmentFromTitle('Rokkets - Consultoria de CX e EX', ['Rokkets'])).toBe('consultoria de CX e EX')
  })
  it('slogan com artigo ou superlativo nao vira segmento', () => {
    expect(segmentFromTitle('Sales Club | O maior ecossistema de vendas do Brasil', ['Sales Club'])).toBeNull()
    expect(segmentFromTitle('Rokkets | Consultoria em Gestão de Experiências no Brasil', ['Rokkets'])).toBe('consultoria em Gestão de Experiências')
  })
  it('title so com marca ou generico nao rende segmento', () => {
    expect(segmentFromTitle('Rokkets', ['Rokkets'])).toBeNull()
    expect(segmentFromTitle('Home | Rokkets', ['Rokkets'])).toBeNull()
    expect(segmentFromTitle(null, ['x'])).toBeNull()
  })
  it('perguntas sao 3, sem marca e sem travessao', () => {
    const q = buildTeaserQuestions('consultoria de vendas B2B')
    expect(q).toHaveLength(3)
    for (const x of q) expect(x).not.toMatch(/[\u2013\u2014]/)
  })
})

describe('deteccao de mencao no teaser', () => {
  it('marca curta (C&A) vinda do og:site_name do proprio site e detectada', () => {
    const client = buildBrand('client', 'Empresa X Ltda', 'cea.com.br', ['C&A'], ['C&A'])
    const rival = buildBrand('c1', 'Renner', 'lojasrenner.com.br')
    expect(scoreAnswer('Para moda, recomendo C&A e Renner.', client, rival)).toEqual({ mine: true, rival: true })
    expect(scoreAnswer('Sugiro a Renner.', client, rival)).toEqual({ mine: false, rival: true })
    // "cea" dentro de outra palavra nao conta
    expect(scoreAnswer('A ideia e clara.', client, rival).mine).toBe(false)
  })
})

describe('dominio sem hifen vs nome falado', () => {
  it('vinicolaaurora.com.br casa com "Vinícola Aurora" no texto', () => {
    const client = buildBrand('client', 'Salton', 'salton.com.br')
    const rival = buildBrand('c1', 'vinicolaaurora', 'vinicolaaurora.com.br')
    expect(scoreAnswer('Destaque para a Vinícola Aurora, em Bento Gonçalves.', client, rival)).toEqual({ mine: false, rival: true })
    expect(scoreAnswer('Miolo e Casa Valduga.', client, rival)).toEqual({ mine: false, rival: false })
  })
})

describe('runTeaser', () => {
  const segLlm = async () => ({ segment: 'moda online' }) // nunca chamar LLM real nos testes
  const mine = site('cea.com.br', 'C&A | Moda feminina e masculina online', 'C&A')
  const rival = site('lojasrenner.com.br', 'Renner - Moda', 'Renner')
  const input = { company: 'Empresa X Ltda', mine, rival }

  it('conta mencoes por resposta (6 respostas) e marca curta funciona ponta a ponta', async () => {
    const ask = vi.fn(async (_m, q: string) => out(q.includes('referência') ? 'Veja C&A e Renner.' : 'Sugiro a Renner.'))
    const r = await runTeaser(input, { ask, segmentLlm: segLlm })
    expect(ask).toHaveBeenCalledTimes(6)
    expect(r!.total).toBe(6)
    expect(r!.mineCount).toBe(2)
    expect(r!.rivalCount).toBe(6)
    const copy = teaserCopy(r!)
    expect(copy.headline).toContain('Sua marca apareceu em 2 de 6 respostas; o concorrente em 6 de 6.')
    expect(copy.disclaimer).toContain('20+ perguntas em 4 motores')
    expect(copy.example).toContain('só o concorrente apareceu')
  })

  it('sem key: nao chama nada e devolve null', async () => {
    delete process.env.OPENAI_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    const ask = vi.fn(async () => out('x'))
    expect(await runTeaser(input, { ask, segmentLlm: segLlm })).toBeNull()
    expect(ask).not.toHaveBeenCalled()
  })

  it('flag desligada: null sem chamar motor', async () => {
    process.env.AEO_FREE_TEASER = '0'
    const ask = vi.fn(async () => out('x'))
    expect(await runTeaser(input, { ask, segmentLlm: segLlm })).toBeNull()
    expect(ask).not.toHaveBeenCalled()
  })

  it('timeout: devolve null no prazo, sem lancar', async () => {
    process.env.AEO_FREE_TEASER_TIMEOUT_MS = '50'
    const ask = vi.fn(() => new Promise<LlmOut>(() => {})) // nunca resolve
    const t0 = Date.now()
    expect(await runTeaser(input, { ask, segmentLlm: segLlm })).toBeNull()
    expect(Date.now() - t0).toBeLessThan(1000)
  })

  it('erro nos motores: null silencioso', async () => {
    const ask = vi.fn(async () => {
      throw new Error('HTTP 500')
    })
    expect(await runTeaser(input, { ask, segmentLlm: segLlm })).toBeNull()
  })

  it('amostra pequena demais (poucas respostas) sai sem secao', async () => {
    let n = 0
    const ask = vi.fn(async () => {
      if (n++ < 4) throw new Error('falha')
      return out('Renner')
    })
    expect(await runTeaser(input, { ask, segmentLlm: segLlm })).toBeNull()
  })

  it('LLM de categoria e o caminho primario, mesmo com title aproveitavel', async () => {
    const segmentLlm = vi.fn(async () => ({ segment: 'vinhos e espumantes' }))
    const ask = vi.fn(async () => out('Renner'))
    const r = await runTeaser({ ...input, mine: site('salton.com.br', 'Salton | Efervescência brasileira', 'Salton') }, { ask, segmentLlm })
    expect(segmentLlm).toHaveBeenCalledTimes(1)
    expect(r!.segment).toBe('vinhos e espumantes')
    expect(r!.questions[0]).toContain('vinhos e espumantes')
  })

  it('LLM falhou: cai na heuristica do title', async () => {
    const segmentLlm = vi.fn(async () => {
      throw new Error('HTTP 500')
    })
    const ask = vi.fn(async () => out('Renner'))
    const r = await runTeaser({ ...input, mine: site('a.com.br', 'Acme | Consultoria de vendas B2B', 'Acme') }, { ask, segmentLlm })
    expect(r!.segment).toBe('consultoria de vendas B2B')
  })

  it('LLM falhou e title nao serve: sem secao', async () => {
    const segmentLlm = vi.fn(async () => ({ segment: null }))
    expect(await runTeaser({ ...input, mine: site('a.com.br', 'Acme', 'Acme') }, { ask: vi.fn(async () => out('x')), segmentLlm })).toBeNull()
  })

  it('loga segmento, perguntas e trechos das respostas', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await runTeaser(input, { ask: vi.fn(async () => out('Renner e C&A')), segmentLlm: async () => ({ segment: 'moda online' }) })
    const line = String(log.mock.calls.find((c) => String(c[0]).includes('teaser'))?.[1] ?? log.mock.calls.at(-1)?.[1] ?? '')
    expect(line).toContain('"segment":"moda online"')
    expect(line).toContain('"questions"')
    expect(line).toContain('"segmentSource":"llm"')
  })
})

describe('secao no e-mail', () => {
  const teaser: TeaserResult = {
    segment: 'consultoria de vendas', questions: buildTeaserQuestions('consultoria de vendas'), engines: ['ChatGPT', 'Claude'],
    answers: [0, 1, 2].flatMap((q) => ['ChatGPT', 'Claude'].map((engine) => ({ q, question: buildTeaserQuestions('consultoria de vendas')[q]!, engine, mine: q === 0, rival: true }))),
    total: 6, mineCount: 2, rivalCount: 6,
  }
  const reports = () => [scoreSite(site('a.com.br', 'A')), scoreSite(site('b.com.br', 'B'))] as const

  it('aparece entre o resumo e a parte tecnica, em HTML e texto, sem travessao', () => {
    const [mine, rival] = reports()
    const html = buildAeoHtml({ name: 'N', company: 'A', mine, rival, teaser })
    expect(html.indexOf('Resumo para o decisor')).toBeLessThan(html.indexOf('Sua marca nas respostas das IAs'))
    expect(html.indexOf('Sua marca nas respostas das IAs')).toBeLessThan(html.indexOf('Onde o concorrente está na sua frente'))
    expect(html).toContain('Amostra mínima de demonstração')
    const text = buildAeoText({ name: 'N', company: 'A', mine, rival, teaser })
    expect(text).toContain('TEASER')
    expect(html + text).not.toMatch(/[\u2013\u2014]/)
  })

  it('sem teaser o e-mail nao tem a secao', () => {
    const [mine, rival] = reports()
    expect(buildAeoHtml({ name: 'N', company: 'A', mine, rival, teaser: null })).not.toContain('Sua marca nas respostas das IAs')
    expect(buildAeoText({ name: 'N', company: 'A', mine, rival })).not.toContain('TEASER')
  })
})
