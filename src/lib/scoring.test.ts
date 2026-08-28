import { describe, expect, it } from 'vitest'
import { computeScores, likertToScore, computeBottleneck, formatScore, maturityLabel } from './scoring'
import { QUESTIONS } from './questions'

describe('likertToScore', () => {
  it('mapeia 1..5 para 0..10 conforme PRD secao 5', () => {
    expect(likertToScore(1)).toBe(0)
    expect(likertToScore(2)).toBe(2.5)
    expect(likertToScore(3)).toBe(5)
    expect(likertToScore(4)).toBe(7.5)
    expect(likertToScore(5)).toBe(10)
  })
})

function answersFrom(values: Record<string, number>) {
  // garante que todas as 10 perguntas tenham valor
  const full: Record<string, number> = {}
  for (const q of QUESTIONS) full[q.id] = values[q.id] ?? 3
  return full
}

describe('computeScores', () => {
  it('calcula notas por etapa e nota geral com um respondente conhecido', () => {
    // D: d1=5, d2=5, d3=5 -> notas 10,10,10 -> media 10
    // R: r1=1, r2=1 -> notas 0,0 -> media 0
    // E: e1=3, e2=3, e3=3 -> notas 5,5,5 -> media 5
    // G: g1=4, g2=2 -> notas 7.5, 2.5 -> media 5
    // overall = media das 10 notas: (10+10+10+0+0+5+5+5+7.5+2.5)/10 = 55/10 = 5.5
    const answers = answersFrom({
      d1_icp: 5,
      d2_processo: 5,
      d3_demanda: 5,
      r1_perfil: 1,
      r2_reposicao: 1,
      e1_onboarding: 3,
      e2_treinamento: 3,
      e3_negociacao: 3,
      g1_rituais: 4,
      g2_indicadores: 2,
    })

    const result = computeScores(answers)

    expect(result.scoreD).toBe(10)
    expect(result.scoreR).toBe(0)
    expect(result.scoreE).toBe(5)
    expect(result.scoreG).toBe(5)
    expect(result.scoreOverall).toBe(5.5)
    expect(result.bottleneck).toBe('R')
  })

  it('arredonda para 1 casa decimal', () => {
    // media que gera dizima: d1=3,d2=4,d3=4 -> notas 5, 7.5, 7.5 -> media 6.6666... -> 6.7
    const answers = answersFrom({ d1_icp: 3, d2_processo: 4, d3_demanda: 4 })
    const result = computeScores(answers)
    expect(result.scoreD).toBe(6.7)
  })

  it('resultado exato para todas as respostas = 3 (meio da escala)', () => {
    const answers = answersFrom({})
    const result = computeScores(answers)
    expect(result.scoreD).toBe(5)
    expect(result.scoreR).toBe(5)
    expect(result.scoreE).toBe(5)
    expect(result.scoreG).toBe(5)
    expect(result.scoreOverall).toBe(5)
    // empate total -> prioridade D > R > E > G
    expect(result.bottleneck).toBe('D')
  })
})

describe('computeBottleneck - desempate D > R > E > G', () => {
  it('escolhe a etapa de menor nota', () => {
    expect(computeBottleneck({ D: 8, R: 3, E: 6, G: 7 })).toBe('R')
  })

  it('em empate entre D e R, escolhe D', () => {
    expect(computeBottleneck({ D: 4, R: 4, E: 6, G: 7 })).toBe('D')
  })

  it('em empate entre R e E, escolhe R', () => {
    expect(computeBottleneck({ D: 8, R: 4, E: 4, G: 7 })).toBe('R')
  })

  it('em empate entre E e G, escolhe E', () => {
    expect(computeBottleneck({ D: 8, R: 9, E: 4, G: 4 })).toBe('E')
  })

  it('empate total entre as 4 etapas, escolhe D', () => {
    expect(computeBottleneck({ D: 5, R: 5, E: 5, G: 5 })).toBe('D')
  })
})

describe('formatScore', () => {
  it('usa virgula decimal e 1 casa', () => {
    expect(formatScore(7.3)).toBe('7,3')
    expect(formatScore(10)).toBe('10,0')
    expect(formatScore(0)).toBe('0,0')
  })
})

describe('maturityLabel', () => {
  it('classifica nas 4 faixas do PRD', () => {
    expect(maturityLabel(0)).toBe('Crítico')
    expect(maturityLabel(3.9)).toBe('Crítico')
    expect(maturityLabel(4.0)).toBe('Frágil')
    expect(maturityLabel(5.9)).toBe('Frágil')
    expect(maturityLabel(6.0)).toBe('Em construção')
    expect(maturityLabel(7.9)).toBe('Em construção')
    expect(maturityLabel(8.0)).toBe('Consolidado')
    expect(maturityLabel(10)).toBe('Consolidado')
  })
})
