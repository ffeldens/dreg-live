import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FetchResult } from './safe-fetch'

// Servidor falso: tabela URL -> resposta; "redirect" emula o seguimento de redirects do safeFetch
// (a menos que maxRedirects:0, caso em que devolve a 3xx com location).
type Resp = number | { status?: number; type?: string; body?: string; redirect?: string; fail?: boolean | number; flaky?: { times: number; status: number } }
let table: Record<string, Resp>
const calls: string[] = []
const failCount: Record<string, number> = {}
const flakyCount: Record<string, number> = {}
let inflight = 0
let maxInflight = 0

vi.mock('./safe-fetch', () => ({
  safeFetch: async (url: string, opts: { maxRedirects?: number }): Promise<FetchResult> => {
    calls.push(url)
    // so os arquivos auxiliares contam (a fase 1 da home e das sondas e paralela de proposito)
    const aux = /\/(robots\.txt|llms(-full)?\.txt|sitemap(_index)?\.xml)$/.test(url)
    if (aux) { inflight++; maxInflight = Math.max(maxInflight, inflight) }
    try {
      await new Promise((r) => setTimeout(r, 2))
      return respond(url, opts)
    } finally {
      if (aux) inflight--
    }
  },
}))

function respond(url: string, opts: { maxRedirects?: number }): FetchResult {
  {
    let current = url
    for (let hop = 0; hop < 6; hop++) {
      const raw = table[current]
      const r: Resp = raw === undefined ? { status: 404, type: 'text/html', body: '<!doctype html><html>nf</html>' } : raw
      const o = typeof r === 'number' ? { status: r } : r
      if (o.fail) {
        const n = (failCount[current] = (failCount[current] ?? 0) + 1)
        if (o.fail === true || n <= (o.fail as number)) {
          return { ok: false, status: 0, finalUrl: current, location: null, contentType: '', body: '', error: 'The operation was aborted' }
        }
      }
      if (o.flaky) {
        const n = (flakyCount[current] = (flakyCount[current] ?? 0) + 1)
        if (n <= o.flaky.times) return { ok: true, status: o.flaky.status, finalUrl: current, location: null, contentType: 'text/html', body: '' }
      }
      if (o.redirect) {
        const loc = new URL(o.redirect, current).toString()
        if ((opts.maxRedirects ?? 5) === 0) return { ok: true, status: 301, finalUrl: current, location: loc, contentType: '', body: '' }
        current = loc
        continue
      }
      return { ok: true, status: o.status ?? 200, finalUrl: current, location: null, contentType: o.type ?? 'text/plain', body: o.body ?? '' }
    }
    return { ok: false, status: 0, finalUrl: current, location: null, contentType: '', body: '', error: 'redirects demais' }
  }
}

import { analyzeSite, fetchTuning } from './analyze'

const HOME = { type: 'text/html', body: '<!doctype html><html><head><title>Home</title></head><body><h1>x</h1></body></html>' }
const ROBOTS = { body: 'User-agent: *\nDisallow: /wp-admin/\nSitemap: https://www.site.com.br/sitemap_index.xml\n' }
const SITEMAP = { type: 'text/xml', body: '<?xml version="1.0"?><sitemapindex><sitemap/></sitemapindex>' }
const LLMS = { body: '# Site\n> resumo do negocio para IAs' }

/** raiz redireciona para www em tudo, como Indigo/Estapar/Autovagas */
function rootToWww(extra: Record<string, Resp> = {}): Record<string, Resp> {
  const t: Record<string, Resp> = {
    'http://site.com.br/': { redirect: 'https://www.site.com.br/' },
    'https://site.com.br/': { redirect: 'https://www.site.com.br/' },
    'https://site.com.br/robots.txt': { redirect: 'https://www.site.com.br/robots.txt' },
    'https://www.site.com.br/': HOME,
    'https://www.site.com.br/robots.txt': ROBOTS,
    'https://www.site.com.br/sitemap.xml': { redirect: '/sitemap_index.xml' },
    'https://www.site.com.br/sitemap_index.xml': SITEMAP,
    'https://www.site.com.br/llms.txt': LLMS,
  }
  return { ...t, ...extra }
}

const run = (host = 'site.com.br') => analyzeSite(new URL(`https://${host}`))

beforeEach(() => {
  fetchTuning.backoffMs = [0, 0]
  fetchTuning.staggerMs = 0
  calls.length = 0
  for (const k of Object.keys(failCount)) delete failCount[k]
  for (const k of Object.keys(flakyCount)) delete flakyCount[k]
  inflight = 0
  maxInflight = 0
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
})

describe('analyzeSite: redirect raiz -> www', () => {
  it('le o robots.txt e marca www/raiz como coerentes (defeitos 1 e 3)', async () => {
    table = rootToWww()
    const a = await run()
    expect(a.robots.found).toBe(true)
    expect(a.robots.crawlers).not.toBeNull()
    expect(a.wwwCoherent).toBe(true)
  })

  it('busca os arquivos auxiliares na origem canonica (apos o redirect), nao na raiz', async () => {
    table = rootToWww()
    await run()
    expect(calls).toContain('https://www.site.com.br/robots.txt')
    expect(calls).not.toContain('https://site.com.br/robots.txt')
  })

  it('robots sobrevive a um timeout isolado (retry): nao vira n/d', async () => {
    table = rootToWww({ 'https://www.site.com.br/robots.txt': { ...ROBOTS, fail: 1 } })
    const a = await run()
    expect(a.robots.found).toBe(true)
  })

  it('robots so vira n/d se a rede falha mesmo apos o retry', async () => {
    table = rootToWww({ 'https://www.site.com.br/robots.txt': { fail: true } })
    const a = await run()
    expect(a.robots.found).toBeNull()
    expect(a.robots.crawlers).toBeNull()
  })
})

describe('analyzeSite: coerencia www/raiz em qualquer sentido', () => {
  it('www -> raiz (sentido classico) continua coerente', async () => {
    table = {
      'http://site.com.br/': { redirect: 'https://site.com.br/' },
      'https://site.com.br/': HOME,
      'https://www.site.com.br/': { redirect: 'https://site.com.br/' },
    }
    expect((await run()).wwwCoherent).toBe(true)
  })

  it('os dois hosts servindo conteudo direto continua incoerente', async () => {
    table = { 'https://site.com.br/': HOME, 'https://www.site.com.br/': HOME }
    expect((await run()).wwwCoherent).toBe(false)
  })

  it('entrada ja com www e raiz redirecionando para ele e coerente', async () => {
    table = {
      'https://www.site.com.br/': HOME,
      'https://site.com.br/': { redirect: 'https://www.site.com.br/' },
    }
    expect((await run('www.site.com.br')).wwwCoherent).toBe(true)
  })
})

describe('analyzeSite: sitemap', () => {
  it('/sitemap.xml que redireciona para sitemap_index.xml conta como existente (defeito 2)', async () => {
    table = rootToWww({ 'https://www.site.com.br/robots.txt': { body: 'User-agent: *\nDisallow:\n' } }) // sem diretiva Sitemap
    expect((await run()).sitemap).toBe(true)
  })

  it('acha o sitemap pela diretiva do robots quando /sitemap.xml nao existe', async () => {
    table = rootToWww({ 'https://www.site.com.br/sitemap.xml': 404 })
    expect((await run()).sitemap).toBe(true) // via sitemap_index.xml
  })

  it('diretiva do robots apontando para 404 nao conta', async () => {
    table = rootToWww({ 'https://www.site.com.br/sitemap.xml': 404, 'https://www.site.com.br/sitemap_index.xml': 404 })
    expect((await run()).sitemap).toBe(false)
  })

  it('sem sitemap algum: false', async () => {
    table = rootToWww({
      'https://www.site.com.br/sitemap.xml': 404,
      'https://www.site.com.br/sitemap_index.xml': 404,
      'https://www.site.com.br/robots.txt': { body: 'User-agent: *\nDisallow:\n' },
    })
    expect((await run()).sitemap).toBe(false)
  })
})

describe('analyzeSite: llms.txt, 404 vs n/d', () => {
  it('404 do servidor = false ("Nao"), nao null (defeito 4)', async () => {
    table = rootToWww({ 'https://www.site.com.br/llms.txt': { status: 404, type: 'text/html', body: '<!doctype html><html>nao</html>' } })
    const a = await run()
    expect(a.llmsTxt).toBe(false)
    expect(a.llmsFullTxt).toBe(false)
  })

  it('timeout persistente = null (n/d); timeout isolado se recupera pelo retry', async () => {
    table = rootToWww({ 'https://www.site.com.br/llms.txt': { fail: true } })
    expect((await run()).llmsTxt).toBeNull()
    for (const k of Object.keys(failCount)) delete failCount[k]
    table = rootToWww({ 'https://www.site.com.br/llms.txt': { ...LLMS, fail: 1 } })
    expect((await run()).llmsTxt).toBe(true)
  })

  it('5xx e 429 = a checagem falhou (n/d), nao "Nao"', async () => {
    table = rootToWww({ 'https://www.site.com.br/llms.txt': 503 })
    expect((await run()).llmsTxt).toBeNull()
  })

  it('llms.txt valido = true', async () => {
    table = rootToWww()
    expect((await run()).llmsTxt).toBe(true)
  })
})

describe('analyzeSite: resiliencia de rede (n/d do parkindigo na Vercel)', () => {
  it('recupera na 3a tentativa (2 falhas de rede seguidas) em robots e sitemap', async () => {
    table = rootToWww({
      'https://www.site.com.br/robots.txt': { ...ROBOTS, fail: 2 },
      'https://www.site.com.br/sitemap_index.xml': { ...SITEMAP, fail: 2 },
      'https://www.site.com.br/sitemap.xml': { fail: true },
    })
    const a = await run()
    expect(a.robots.found).toBe(true)
    expect(a.sitemap).toBe(true)
  })

  it('503/429 transitorio no MESMO arquivo e repetido e se recupera', async () => {
    table = rootToWww({
      'https://www.site.com.br/robots.txt': { ...ROBOTS, flaky: { times: 2, status: 429 } },
      'https://www.site.com.br/llms.txt': { ...LLMS, flaky: { times: 1, status: 503 } },
    })
    const a = await run()
    expect(a.robots.found).toBe(true)
    expect(a.llmsTxt).toBe(true)
  })

  it('404 nao e repetido (resposta do servidor)', async () => {
    table = rootToWww()
    await run()
    expect(calls.filter((c) => c.endsWith('/llms-full.txt'))).toHaveLength(1)
  })

  it('falha persistente tenta 3 vezes e vira n/d', async () => {
    table = rootToWww({ 'https://www.site.com.br/robots.txt': { fail: true } })
    const a = await run()
    expect(a.robots.found).toBeNull()
    expect(calls.filter((c) => c.endsWith('/robots.txt'))).toHaveLength(3)
  })

  it('limita a concorrencia dos arquivos por site', async () => {
    table = rootToWww()
    await run()
    expect(maxInflight).toBeLessThanOrEqual(fetchTuning.concurrency)
  })

  it('loga falha de fetch estruturada (host, fase, arquivo, tentativa, erro)', async () => {
    table = rootToWww({ 'https://www.site.com.br/robots.txt': { fail: 1 } })
    const warn = vi.mocked(console.warn)
    await run()
    const lines = warn.mock.calls.map((c) => JSON.parse(String(c[0])))
    expect(lines).toContainEqual(expect.objectContaining({ evt: 'aeo.fetch', host: 'site.com.br', target: 'www.site.com.br', phase: 'files', path: '/robots.txt', attempt: 1, ok: false }))
    const info = vi.mocked(console.info).mock.calls.map((c) => JSON.parse(String(c[0])))
    expect(info.at(-1)).toMatchObject({ evt: 'aeo.analyze', host: 'site.com.br', robots: 200 })
  })

  it('respeita o orcamento: sem tempo, nao refaz tentativas', async () => {
    const prev = fetchTuning.budgetMs
    fetchTuning.budgetMs = 0
    try {
      table = rootToWww({ 'https://www.site.com.br/robots.txt': { fail: true } })
      await run()
      expect(calls.filter((c) => c.endsWith('/robots.txt'))).toHaveLength(1)
    } finally {
      fetchTuning.budgetMs = prev
    }
  })
})
