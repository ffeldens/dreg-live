/**
 * Agregacao dos dados do telao (/live), calculada no cliente a partir das
 * linhas anonimas de `responses` (PRD secao 6.1 - alternativa preferida).
 *
 * Decisao de produto: uma resposta marcada `hidden` pelo admin (ex.: aberta
 * ofensiva) sai do telao por completo - contador, medias, ranking e nuvem -
 * nao so da nuvem de palavras. E o "oculta resposta" da palavra ao pe da
 * letra: remove a pessoa do show ao vivo. O resultado individual dela em
 * /resultado/[id] continua intacto.
 */

import { QUESTIONS, STAGE_NAMES, type Stage } from './questions'
import { likertToScore, computeBottleneck } from './scoring'

export interface LiveResponseRow {
  id: string
  answers: Record<string, number>
  open_answer: string
  score_overall: number
  score_d: number
  score_r: number
  score_e: number
  score_g: number
  bottleneck: Stage
  hidden: boolean
  created_at: string
}

export interface QuestionRankingEntry {
  id: string
  stage: Stage
  shortLabel: string
  avgScore: number
  n: number
}

export interface LiveAggregate {
  respondents: number
  overall: number
  d: number
  r: number
  e: number
  g: number
  bottleneck: Stage
  questionRanking: QuestionRankingEntry[] // pior -> melhor
  openAnswers: string[] // para nuvem/fallback, na ordem de chegada
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

export function computeLiveAggregate(rows: LiveResponseRow[]): LiveAggregate {
  const visible = rows.filter((r) => !r.hidden)

  if (visible.length === 0) {
    return {
      respondents: 0,
      overall: 0,
      d: 0,
      r: 0,
      e: 0,
      g: 0,
      bottleneck: 'D',
      questionRanking: QUESTIONS.map((q) => ({
        id: q.id,
        stage: q.stage,
        shortLabel: q.shortLabel,
        avgScore: 0,
        n: 0,
      })),
      openAnswers: [],
    }
  }

  const overall = average(visible.map((r) => r.score_overall))
  const d = average(visible.map((r) => r.score_d))
  const r = average(visible.map((r) => r.score_r))
  const e = average(visible.map((r) => r.score_e))
  const g = average(visible.map((r) => r.score_g))

  const bottleneck = computeBottleneck({ D: d, R: r, E: e, G: g })

  const questionRanking: QuestionRankingEntry[] = QUESTIONS.map((q) => {
    const values = visible
      .map((row) => row.answers[q.id])
      .filter((v): v is number => typeof v === 'number')
      .map(likertToScore)
    return {
      id: q.id,
      stage: q.stage,
      shortLabel: q.shortLabel,
      avgScore: average(values),
      n: values.length,
    }
  }).sort((a, b) => a.avgScore - b.avgScore)

  // Linhas parciais (fluxo 10 likert -> aberta -> contato, ver
  // /api/partial) podem ter chegado ate aqui sem a aberta ainda -
  // open_answer fica '' nesse caso. Exclui da nuvem/fallback: nao e "sem
  // resposta ainda" no sentido que a nuvem trata (ela conta quantas
  // respostas ABERTAS existem pra decidir o fallback de frases rolando).
  const openAnswers = visible
    .filter((r) => r.open_answer.trim().length > 0)
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((r) => r.open_answer)

  return { respondents: visible.length, overall, d, r, e, g, bottleneck, questionRanking, openAnswers }
}

export { STAGE_NAMES }
