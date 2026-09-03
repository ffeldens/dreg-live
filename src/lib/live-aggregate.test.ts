import { describe, expect, it } from 'vitest'
import { computeLiveAggregate, type LiveResponseRow } from './live-aggregate'
import { computeScores } from './scoring'
import { QUESTIONS } from './questions'

function makeRow(id: string, likert: Record<string, number>, opts: Partial<LiveResponseRow> = {}): LiveResponseRow {
  const answers: Record<string, number> = {}
  for (const q of QUESTIONS) answers[q.id] = likert[q.id] ?? 3
  const scores = computeScores(answers)
  return {
    id,
    answers,
    open_answer: opts.open_answer ?? 'resposta padrao',
    score_overall: scores.scoreOverall,
    score_d: scores.scoreD,
    score_r: scores.scoreR,
    score_e: scores.scoreE,
    score_g: scores.scoreG,
    bottleneck: scores.bottleneck,
    hidden: opts.hidden ?? false,
    created_at: opts.created_at ?? new Date(Number(id)).toISOString(),
  }
}

describe('computeLiveAggregate', () => {
  it('retorna zerado quando nao ha respostas visiveis', () => {
    const agg = computeLiveAggregate([])
    expect(agg.respondents).toBe(0)
    expect(agg.overall).toBe(0)
  })

  it('agrega media exata de duas respostas conhecidas', () => {
    // respondente 1: tudo 5 (nota 10 em tudo) -> overall 10, D=R=E=G=10
    // respondente 2: tudo 1 (nota 0 em tudo) -> overall 0, D=R=E=G=0
    const r1 = makeRow('1', Object.fromEntries(QUESTIONS.map((q) => [q.id, 5])))
    const r2 = makeRow('2', Object.fromEntries(QUESTIONS.map((q) => [q.id, 1])))

    const agg = computeLiveAggregate([r1, r2])

    expect(agg.respondents).toBe(2)
    expect(agg.overall).toBe(5)
    expect(agg.d).toBe(5)
    expect(agg.r).toBe(5)
    expect(agg.e).toBe(5)
    expect(agg.g).toBe(5)

    // ranking das perguntas: todas empatadas em 5 (media entre 10 e 0)
    for (const entry of agg.questionRanking) {
      expect(entry.avgScore).toBe(5)
      expect(entry.n).toBe(2)
    }
  })

  it('ordena o ranking das perguntas do pior para o melhor', () => {
    const r1 = makeRow('1', { d1_icp: 1, d2_processo: 5, d3_demanda: 3 })
    const agg = computeLiveAggregate([r1])
    const scores = agg.questionRanking.map((e) => e.avgScore)
    const sorted = [...scores].sort((a, b) => a - b)
    expect(scores).toEqual(sorted)
    expect(agg.questionRanking[0]!.id).toBe('d1_icp') // menor nota primeiro
  })

  it('exclui respostas ocultas de todos os agregados (contador, medias, nuvem)', () => {
    const visible = makeRow('1', Object.fromEntries(QUESTIONS.map((q) => [q.id, 5])), {
      open_answer: 'resposta visivel',
    })
    const hidden = makeRow('2', Object.fromEntries(QUESTIONS.map((q) => [q.id, 1])), {
      hidden: true,
      open_answer: 'resposta ocultada',
    })

    const agg = computeLiveAggregate([visible, hidden])

    expect(agg.respondents).toBe(1)
    expect(agg.overall).toBe(10)
    expect(agg.openAnswers).toEqual(['resposta visivel'])
  })

  it('conta linha parcial (10 likert sem aberta ainda) no respondents, mas exclui da nuvem', () => {
    // Fluxo 10 likert -> aberta -> contato: /api/partial grava a linha
    // assim que o likert termina, com open_answer='' ate a aberta chegar.
    const completa = makeRow('1', Object.fromEntries(QUESTIONS.map((q) => [q.id, 5])), {
      open_answer: 'gargalo real',
    })
    const parcial = makeRow('2', Object.fromEntries(QUESTIONS.map((q) => [q.id, 3])), {
      open_answer: '',
    })

    const agg = computeLiveAggregate([completa, parcial])

    expect(agg.respondents).toBe(2) // parcial conta - ja tem scores
    expect(agg.openAnswers).toEqual(['gargalo real']) // mas nao entra na nuvem
  })
})
