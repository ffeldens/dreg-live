import { describe, expect, it } from 'vitest'
import {
  computeGroupStats,
  computeDivergence,
  isSmallSample,
  formatSessionLabel,
  formatEventDate,
  SMALL_SAMPLE_THRESHOLD,
  BENCHMARK_COHORT_MIN_N,
  type ScoreRow,
} from './comparison'

function row(overrides: Partial<ScoreRow> = {}): ScoreRow {
  return {
    score_overall: 5,
    score_d: 5,
    score_r: 5,
    score_e: 5,
    score_g: 5,
    bottleneck: 'D',
    ...overrides,
  }
}

describe('computeGroupStats', () => {
  it('retorna zerado para grupo vazio', () => {
    const stats = computeGroupStats([])
    expect(stats.n).toBe(0)
    expect(stats.overall).toBe(0)
    expect(stats.bottleneckPct).toEqual({ D: 0, R: 0, E: 0, G: 0 })
  })

  it('calcula medias exatas e distribuicao de gargalo em %', () => {
    const rows: ScoreRow[] = [
      row({ score_overall: 10, score_d: 10, bottleneck: 'D' }),
      row({ score_overall: 0, score_d: 0, bottleneck: 'D' }),
      row({ score_overall: 5, score_d: 5, bottleneck: 'E' }),
      row({ score_overall: 5, score_d: 5, bottleneck: 'G' }),
    ]
    const stats = computeGroupStats(rows)
    expect(stats.n).toBe(4)
    expect(stats.overall).toBe(5) // (10+0+5+5)/4
    expect(stats.d).toBe(5)
    // 2 de 4 = D; 1 de 4 = E; 1 de 4 = G
    expect(stats.bottleneckPct.D).toBe(50)
    expect(stats.bottleneckPct.E).toBe(25)
    expect(stats.bottleneckPct.G).toBe(25)
    expect(stats.bottleneckPct.R).toBe(0)
  })
})

describe('computeDivergence', () => {
  it('retorna null se um dos lados nao tem respostas', () => {
    expect(computeDivergence(computeGroupStats([]), computeGroupStats([row()]))).toBeNull()
  })

  it('identifica a etapa com maior delta absoluto e a direcao', () => {
    const a = computeGroupStats([row({ score_d: 8, score_r: 5, score_e: 5, score_g: 5 })])
    const b = computeGroupStats([row({ score_d: 2, score_r: 5, score_e: 6, score_g: 4 })])
    const div = computeDivergence(a, b)
    expect(div).not.toBeNull()
    expect(div!.stage).toBe('D') // delta 6, maior que E (1) e G (1)
    expect(div!.deltaAbs).toBe(6)
    expect(div!.leader).toBe('a') // A tem nota maior em D (8 > 2)
  })

  it('aponta o lado B como lider quando B tem a nota maior na etapa divergente', () => {
    const a = computeGroupStats([row({ score_d: 3, score_r: 5, score_e: 5, score_g: 5 })])
    const b = computeGroupStats([row({ score_d: 9, score_r: 5, score_e: 5, score_g: 5 })])
    const div = computeDivergence(a, b)
    expect(div!.stage).toBe('D')
    expect(div!.leader).toBe('b')
  })
})

describe('isSmallSample', () => {
  it('usa o limiar de 10 respondentes (regra de honestidade estatistica)', () => {
    expect(SMALL_SAMPLE_THRESHOLD).toBe(10)
    expect(isSmallSample(computeGroupStats(Array.from({ length: 9 }, () => row())))).toBe(true)
    expect(isSmallSample(computeGroupStats(Array.from({ length: 10 }, () => row())))).toBe(false)
  })
})

describe('BENCHMARK_COHORT_MIN_N', () => {
  it('e 30, conforme a regra de corte por audience_type no /comparar vs benchmark', () => {
    expect(BENCHMARK_COHORT_MIN_N).toBe(30)
  })
})

describe('formatSessionLabel', () => {
  it('combina title + audience_type + city + event_date', () => {
    const label = formatSessionLabel({
      title: 'Imersão Comercial',
      audience_type: 'lojistas',
      city: 'Teresina',
      event_date: '2026-09-02',
    })
    expect(label).toBe('Imersão Comercial (lojistas, Teresina) 02/09/2026')
  })

  it('funciona so com o titulo quando nao ha metadados', () => {
    expect(
      formatSessionLabel({ title: 'Teste', audience_type: null, city: null, event_date: null }),
    ).toBe('Teste')
  })
})

describe('formatEventDate', () => {
  it('converte YYYY-MM-DD para DD/MM/YYYY', () => {
    expect(formatEventDate('2026-09-02')).toBe('02/09/2026')
  })
})
