/**
 * Calculo das notas do Diagnostico DREG (PRD secao 5).
 *
 * - Likert v (1-5) -> nota 0-10: nota = (v - 1) * 2.5
 * - Nota da etapa = media das notas das perguntas da etapa.
 * - Nota geral = media simples das 10 perguntas.
 * - Gargalo = etapa de menor nota; empate: D > R > E > G.
 */

import { QUESTIONS, type Stage } from './questions'

export type Answers = Record<string, number>

export interface ScoreResult {
  scoreOverall: number
  scoreD: number
  scoreR: number
  scoreE: number
  scoreG: number
  bottleneck: Stage
}

export const MATURITY_BANDS = [
  { max: 3.9, label: 'Crítico' },
  { max: 5.9, label: 'Frágil' },
  { max: 7.9, label: 'Em construção' },
  { max: 10, label: 'Consolidado' },
] as const

/** Converte uma resposta Likert (1-5) em nota 0-10. */
export function likertToScore(v: number): number {
  return (v - 1) * 2.5
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  const sum = values.reduce((acc, v) => acc + v, 0)
  return sum / values.length
}

function scoresForStage(answers: Answers, stage: Stage): number[] {
  return QUESTIONS.filter((q) => q.stage === stage).map((q) => likertToScore(answers[q.id] ?? 0))
}

/** Ordem de desempate do gargalo: Desenhar > Recrutar > Educar > Gerenciar. */
const BOTTLENECK_PRIORITY: Stage[] = ['D', 'R', 'E', 'G']

export function computeBottleneck(byStage: Record<Stage, number>): Stage {
  let winner: Stage = BOTTLENECK_PRIORITY[0]!
  let winnerScore = byStage[winner]
  for (const stage of BOTTLENECK_PRIORITY.slice(1)) {
    const score = byStage[stage]
    if (score < winnerScore) {
      winner = stage
      winnerScore = score
    }
  }
  return winner
}

/** Calcula as 5 notas (D/R/E/G/overall) e o gargalo para um conjunto de respostas de UM respondente. */
export function computeScores(answers: Answers): ScoreResult {
  const scoreD = round1(average(scoresForStage(answers, 'D')))
  const scoreR = round1(average(scoresForStage(answers, 'R')))
  const scoreE = round1(average(scoresForStage(answers, 'E')))
  const scoreG = round1(average(scoresForStage(answers, 'G')))

  // Nota geral: media simples das 10 perguntas (equivalente a media das 4
  // etapas ponderada por numero de perguntas, conforme PRD 5).
  const allScores = QUESTIONS.map((q) => likertToScore(answers[q.id] ?? 0))
  const scoreOverall = round1(average(allScores))

  const bottleneck = computeBottleneck({ D: scoreD, R: scoreR, E: scoreE, G: scoreG })

  return { scoreOverall, scoreD, scoreR, scoreE, scoreG, bottleneck }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export function maturityLabel(score: number): string {
  for (const band of MATURITY_BANDS) {
    if (score <= band.max) return band.label
  }
  return MATURITY_BANDS[MATURITY_BANDS.length - 1]!.label
}

/** Formata numero com virgula decimal e 1 casa, ex.: 7.3 -> "7,3". */
export function formatScore(score: number): string {
  return score.toFixed(1).replace('.', ',')
}
