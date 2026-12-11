import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { renderEvolution } from '../monitor/evolution-html'
import { round } from '../monitor/helpers.test-util'
import type { RoundRow, SubscriptionRow } from '../monitor/types'
import { buildBrand } from './brands'
import { buildReport } from './report'
import { renderReport, sentimentBlock } from './report-html'
import { aggregateSentiment, buildSentimentBlocks, collectPassages, passageFor, pctSplit, sentimentPrompt } from './sentiment'
import type { AnswerRecord, BrandSentiment, BuyerQuestion, EngineMeta, Profile } from './types'

const brands = [buildBrand('client', 'Autovagas', 'autovagas.com.br'), buildBrand('c1', 'Estapar', 'estapar.com.br')]
const ans = (q: number, engine: string, text: string, client = true, c1 = false): AnswerRecord =>
  ({
    q, engine, text, citations: [],
    mentions: { client: { mentioned: client, cited: false }, c1: { mentioned: c1, cited: false } },
  }) as unknown as AnswerRecord

const answers = (n: number, text = 'A Autovagas é uma operadora de estacionamentos. Atende shoppings.') =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i % 2 ? 'gemini' : 'chatgpt'}:${i + 1}`, ans(i + 1, i % 2 ? 'gemini' : 'chatgpt', text)]))

describe('trechos', () => {
  it('pega so as frases que citam a marca (mais a seguinte)', () => {
    const t = passageFor('Existem varias opcoes. A Autovagas atua em shoppings. Tem boa avaliacao. Outras empresas existem tambem.', brands[0]!)
    expect(t).toContain('Autovagas atua em shoppings')
    expect(t).toContain('boa avaliacao')
    expect(t).not.toContain('varias opcoes')
  })
  it('sem a marca no texto: null', () => {
    expect(passageFor('So fala da Estapar.', brands[0]!)).toBeNull()
  })
  it('limita por marca e intercala motores', () => {
    const ps = collectPassages(brands, answers(30)).filter((p) => p.brand === 'client')
    expect(ps).toHaveLength(14)
    expect(ps.slice(0, 2).map((p) => p.engine).sort()).toEqual(['chatgpt', 'gemini'])
  })
  it('marca com menos de 3 trechos nao vai ao prompt (sem custo)', () => {
    const ps = collectPassages(brands, answers(2))
    expect(buildSentimentBlocks(brands, ps)).toEqual([])
    expect(buildSentimentBlocks(brands, collectPassages(brands, answers(3)))).toHaveLength(1)
    expect(sentimentPrompt('x', ['<marca>'])).toContain('NÃO é positivo')
  })
})

describe('agregacao', () => {
  const ps = collectPassages(brands, answers(6))
  const llm = (o: unknown) => JSON.stringify(o)
  const good = llm({
    brands: [{
      brand: 'client',
      passages: [
        { id: 'client.1', s: 'pos' }, { id: 'client.2', s: 'positivo' }, { id: 'client.3', s: 'neu' },
        { id: 'client.4', s: 'neg' }, { id: 'client.5', s: 'neu' }, { id: 'client.6', s: 'pos' },
        { id: 'client.99', s: 'neg' }, // id inexistente: ignorado
      ],
      themes: [
        { label: 'Atendimento em shoppings', s: 'pos', ids: ['client.1', 'client.2', 'client.6'] },
        { label: 'Reclamações de preço', s: 'neg', ids: ['client.4', 'client.3'] }, // maioria nao negativa: vira neutro
        { label: 'Tema inventado', s: 'pos', ids: ['client.1'] }, // so 1 trecho: descartado
        { label: 'Sem evidência', s: 'pos', ids: ['client.77', 'client.88'] },
        { label: 'Com — travessão', s: 'pos', ids: ['client.1', 'client.2'] },
      ],
    }],
  })

  it('percentuais saem da contagem dos trechos classificados e somam 100', () => {
    const r = aggregateSentiment(good, brands, ps)!
    const c = r.find((x) => x.key === 'client')!
    expect(c.sufficient).toBe(true)
    expect(c.analyzed).toBe(6)
    expect([c.positivePct, c.neutralPct, c.negativePct]).toEqual([50, 33, 17])
    expect(c.net).toBe(33)
    expect(c.themes.map((t) => t.label)).toEqual(['Atendimento em shoppings', 'Reclamações de preço', 'Com travessão'])
    expect(c.themes.find((t) => t.label === 'Reclamações de preço')!.sentiment).toBe('neutral')
    expect(JSON.stringify(r)).not.toMatch(/[\u2013\u2014]/)
  })
  it('concorrente com menos de 3 trechos: insuficiente, sem percentuais', () => {
    const e = aggregateSentiment(good, brands, ps)!.find((x) => x.key === 'c1')!
    expect(e.sufficient).toBe(false)
    expect(e.positivePct).toBeUndefined()
    expect(e.themes).toEqual([])
  })
  it('resposta malformada ou sem classificacao: undefined (campo ausente)', () => {
    expect(aggregateSentiment('nao e json', brands, ps)).toBeUndefined()
    expect(aggregateSentiment('{"foo":1}', brands, ps)).toBeUndefined()
    expect(aggregateSentiment(llm({ brands: [{ brand: 'client', passages: [{ id: 'client.1', s: 'banana' }] }] }), brands, ps)).toBeUndefined()
  })
  it('classificou menos de 3 de uma marca: insuficiente', () => {
    const r = aggregateSentiment(llm({ brands: [{ brand: 'client', passages: [{ id: 'client.1', s: 'pos' }, { id: 'client.2', s: 'neg' }] }] }), brands, ps)!
    expect(r.find((x) => x.key === 'client')!.sufficient).toBe(false)
  })
  it('nenhuma marca com 3 trechos: linhas insuficientes sem chamar LLM', () => {
    const few = collectPassages(brands, answers(2))
    const r = aggregateSentiment('{"brands":[]}', brands, few)!
    expect(r.every((x) => !x.sufficient)).toBe(true)
  })
  it('pctSplit soma 100', () => {
    expect(pctSplit([1, 1, 1])).toEqual([34, 33, 33])
    expect(pctSplit([0, 0, 0])).toEqual([0, 0, 0])
    expect(pctSplit([7, 0, 0])).toEqual([100, 0, 0])
  })
})

describe('render com e sem o campo', () => {
  const profile = { category: 'estacionamento', valueProp: 'v', audience: 'a', brands } as unknown as Profile
  const engines = [{ id: 'chatgpt', label: 'ChatGPT', model: 'm', search: true }] as EngineMeta[]
  const questions = [
    { id: 1, stage: 'descoberta', text: 'Qual estacionamento?' },
    { id: 2, stage: 'marca', brand: 'client', text: 'A Autovagas faz um bom trabalho?' },
    { id: 3, stage: 'marca', brand: 'c1', text: 'A Estapar faz um bom trabalho?' },
  ] as unknown as BuyerQuestion[]
  const sentiment: BrandSentiment[] = [
    { key: 'client', label: 'Autovagas', host: 'autovagas.com.br', found: 8, analyzed: 8, sufficient: true, positivePct: 63, neutralPct: 25, negativePct: 12, net: 51,
      themes: [{ label: 'preparação para vestibular', sentiment: 'positive', mentions: 4 }, { label: 'reclamações de atendimento', sentiment: 'negative', mentions: 2 }, { label: 'preço médio', sentiment: 'neutral', mentions: 2 }] },
    { key: 'c1', label: 'Estapar', host: 'estapar.com.br', found: 1, analyzed: 0, sufficient: false, themes: [] },
  ]
  const build = (s?: BrandSentiment[]) =>
    buildReport({ company: 'Autovagas', profile, questions, engines, technical: {}, contentPlan: [], sentiment: s, answers: { 'chatgpt:1': ans(1, 'chatgpt', 'Autovagas.'), 'chatgpt:2': ans(2, 'chatgpt', 'A Autovagas atua bem.'), 'chatgpt:3': ans(3, 'chatgpt', 'A Estapar atua.', false, true) } })

  it('com campo: resumo, chips por sinal, insuficiente e ressalva, sem travessao', () => {
    const r = build(sentiment)
    expect(r.sentiment).toHaveLength(2)
    const html = renderReport(r, { variant: 'page' })
    expect(html).toContain('8 menções analisadas: <b style="color:#6AD1D2;">63% positivas</b>, <b>25% neutras</b>')
    expect(html).toContain('12% negativas')
    expect(html).toContain('Temas positivos')
    expect(html).toContain('preparação para vestibular')
    expect(html).toContain('Temas negativos')
    expect(html).toContain('Temas neutros')
    expect(html).toContain('Menções insuficientes para classificar')
    expect(html).toContain('não como pesquisa de reputação')
    expect(html).not.toMatch(/[\u2013\u2014]/)
  })
  it('sem campo (job antigo): secao igual a antes, sem sentimento', () => {
    const r = build(undefined)
    expect('sentiment' in r).toBe(false)
    const html = renderReport(r, { variant: 'page' })
    expect(html).toContain('O que as IAs dizem sobre as marcas')
    expect(html).not.toContain('menções analisadas')
    expect(html).not.toContain('Menções insuficientes')
    expect(sentimentBlock(undefined)).toBe('')
  })
})

describe('pagina de evolucao do Monitor', () => {
  const sub = {
    id: 'id1', created_at: '2026-12-11T12:00:00Z', updated_at: '2026-12-11T12:00:00Z', stripe_subscription_id: 's', stripe_customer_id: 'c', status: 'active',
    name: 'M', company: 'Acme', email: 'm@a.com', whatsapp: null, site_url: 'acme.com.br', competitors: [], pitch: null, lgpd: true, token: 't'.repeat(48),
    plan_interval: 'month', price_cents: 1, next_run_at: null, last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null,
  } as SubscriptionRow
  const mk = (n: number, sentiment?: BrandSentiment[]): RoundRow => ({
    jobId: `j${n}`, reportToken: String(n).repeat(48), createdAt: `2027-0${n}-11T11:00:00Z`, finishedAt: `2027-0${n}-11T11:30:00Z`, status: 'done',
    report: { ...round(`2027-0${n}-11T11:00:00Z`, [['client', 'Acme', 'acme.com.br', 50, 50], ['c1', 'Rival', 'rival.com.br', 30, 30]]), ...(sentiment ? { sentiment } : {}) },
  })
  const s = (over: Partial<BrandSentiment>): BrandSentiment[] => [{ key: 'client', label: 'Acme', host: 'acme.com.br', found: 9, analyzed: 9, sufficient: true, positivePct: 70, neutralPct: 20, negativePct: 10, net: 60, themes: [], ...over }]

  it('mostra % positivo/negativo da ultima medicao; rodada antiga sem o campo nao quebra', () => {
    const html = renderEvolution(sub, [mk(1), mk(2, s({}))], { portalHref: 'p' })
    expect(html).toContain('70% positivo')
    expect(html).toContain('10% negativo')
    expect(html).not.toContain('NaN')
    expect(html).not.toMatch(/[\u2013\u2014]/)
  })
  it('ultima rodada sem o campo: nada de sentimento', () => {
    const html = renderEvolution(sub, [mk(1, s({})), mk(2)], { portalHref: 'p' })
    expect(html).not.toContain('Sentimento')
  })
  it('insuficiente: aviso honesto', () => {
    const html = renderEvolution(sub, [mk(1, s({ sufficient: false, analyzed: 1, positivePct: undefined }))], { portalHref: 'p' })
    expect(html).toContain('menções insuficientes para classificar')
  })
})
