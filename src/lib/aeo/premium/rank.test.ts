import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { buildBrand, detectMentions } from './brands'
import { buildReport, positionRows } from './report'
import { renderReport, positionSection } from './report-html'
import type { AnswerRecord, BuyerQuestion, EngineMeta, Profile } from './types'

const brands = [
  buildBrand('client', 'Autovagas', 'autovagas.com.br'),
  buildBrand('c1', 'Estapar', 'estapar.com.br'),
  buildBrand('c2', 'Indigo', 'indigo.com.br'),
  buildBrand('c3', 'Zul', 'zuldigital.com.br'),
]

describe('rank de mencao (ordem de citacao no texto)', () => {
  it('ordena pela posicao do primeiro match de cada marca', () => {
    const m = detectMentions('A Estapar lidera, depois a Autovagas e por fim a Indigo.', [], brands)
    expect(m.c1!.rank).toBe(1)
    expect(m.client!.rank).toBe(2)
    expect(m.c2!.rank).toBe(3)
    expect(m.c3!.mentioned).toBe(false)
    expect(m.c3!.rank).toBeUndefined()
  })
  it('usa a primeira ocorrencia, nao a ultima', () => {
    const m = detectMentions('Autovagas, Estapar, Autovagas de novo e Estapar.', [], brands)
    expect(m.client!.rank).toBe(1)
    expect(m.c1!.rank).toBe(2)
  })
  it('dominio no texto conta como posicao', () => {
    const m = detectMentions('Veja estapar.com.br e tambem autovagas.com.br', [], brands)
    expect(m.c1!.rank).toBe(1)
    expect(m.client!.rank).toBe(2)
  })
  it('texto sem nenhuma marca: ninguem tem rank', () => {
    const m = detectMentions('Depende do bairro e do horario.', [], brands)
    for (const b of brands) {
      expect(m[b.key]!.mentioned).toBe(false)
      expect(m[b.key]!.rank).toBeUndefined()
    }
  })
  it('marca so citada como fonte (link) fica mencionada, mas sem rank e sem ocupar posicao', () => {
    const m = detectMentions('A Estapar e referencia.', ['https://www.autovagas.com.br/x'], brands)
    expect(m.client!.mentioned).toBe(true)
    expect(m.client!.rank).toBeUndefined()
    expect(m.c1!.rank).toBe(1)
  })
  it('empate de posicao compartilha o rank (competition ranking)', () => {
    const twin = [buildBrand('client', 'Alfa', 'alfa.com.br', ['gemeos']), buildBrand('c1', 'Beta', 'beta.com.br', ['gemeos']), buildBrand('c2', 'Gama', 'gama.com.br')]
    // forca empate: mesmo alias detectado na mesma posicao
    const m = detectMentions('gemeos primeiro, depois gama', [], twin.map((b) => (b.key === 'c2' ? b : { ...b, aliases: ['gemeos'] })))
    expect(m.client!.rank).toBe(1)
    expect(m.c1!.rank).toBe(1)
    expect(m.c2!.rank).toBe(3)
  })
})

const mk = (q: number, engine: string, mentions: AnswerRecord['mentions'], error?: string) =>
  ({ q, engine, text: 'x', citations: [], mentions, error }) as unknown as AnswerRecord
const ment = (rank?: number) => ({ mentioned: true, cited: false, ...(rank ? { rank } : {}) })

describe('agregacao de posicao', () => {
  it('posicao media e distribuicao por marca', () => {
    const recs = [
      mk(1, 'a', { client: ment(1), c1: ment(2) }),
      mk(2, 'a', { client: ment(1), c1: ment(2) }),
      mk(3, 'a', { client: ment(2), c1: ment(1) }),
      mk(4, 'a', { client: { mentioned: false, cited: false }, c1: ment(1) }),
    ]
    const rows = positionRows(brands, recs)!
    const me = rows.find((r) => r.key === 'client')!
    expect(me.appearances).toBe(3)
    expect(me.avgRank).toBe(1.3)
    expect(me.dist).toEqual([67, 33, 0, 0])
    const c1 = rows.find((r) => r.key === 'c1')!
    expect(c1.appearances).toBe(4)
    expect(c1.dist).toEqual([50, 50, 0, 0])
    expect(rows.find((r) => r.key === 'c2')).toBeUndefined()
  })
  it('job antigo (sem rank em nenhuma resposta): undefined', () => {
    expect(positionRows(brands, [mk(1, 'a', { client: ment(), c1: ment() })])).toBeUndefined()
    expect(positionRows(brands, [])).toBeUndefined()
  })
})

describe('relatorio com e sem posicao', () => {
  const profile = { category: 'estacionamento', valueProp: 'v', audience: 'a', brands } as unknown as Profile
  const engines = [{ id: 'chatgpt', label: 'ChatGPT', model: 'm', search: true }] as EngineMeta[]
  const questions = [
    { id: 1, stage: 'descoberta', text: 'Qual estacionamento?' },
    { id: 2, stage: 'comparacao', text: 'Qual o melhor?' },
  ] as unknown as BuyerQuestion[]
  const build = (withRank: boolean) =>
    buildReport({
      company: 'Autovagas', profile, questions, engines, technical: {}, contentPlan: [],
      answers: {
        'chatgpt:1': mk(1, 'chatgpt', { client: ment(withRank ? 1 : undefined), c1: ment(withRank ? 2 : undefined) }),
        'chatgpt:2': mk(2, 'chatgpt', { client: ment(withRank ? 2 : undefined), c1: ment(withRank ? 1 : undefined) }),
      },
    })

  it('com rank: secao com dado medido e ressalva, sem travessao', () => {
    const r = build(true)
    expect(r.position).toBeDefined()
    const html = renderReport(r, { variant: 'page' })
    expect(html).toContain('Em que ordem cada marca é citada')
    expect(html).toContain('1ª marca citada em 50% das vezes')
    expect(html).toContain('não é ranking de preferência')
    expect(html).not.toContain('primeiros nomes')
    expect(html).not.toMatch(/[\u2013\u2014]/)
  })
  it('sem rank (job antigo): omite a subsecao, sem erro e sem n/d', () => {
    const r = build(false)
    expect(r.position).toBeUndefined()
    expect('position' in r).toBe(false)
    expect(positionSection(r)).toBe('')
    const html = renderReport(r, { variant: 'page' })
    expect(html).not.toContain('Em que ordem cada marca é citada')
  })
  it('cliente nunca citado no texto: frase propria, sem quebrar', () => {
    const r = build(true)
    r.position = r.position!.filter((x) => x.key !== 'client')
    expect(positionSection(r)).toContain('não foi citada no texto de nenhuma resposta')
  })
})
