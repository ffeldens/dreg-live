/**
 * Agregacao para /comparar e /benchmark - funcoes puras, sem I/O, pra
 * poder testar o calculo isoladamente (honestidade estatistica importa
 * aqui: o Felipe vai citar esses numeros em conteudo).
 */

import { STAGE_NAMES, type Stage } from './questions'

export const SMALL_SAMPLE_THRESHOLD = 10
export const BENCHMARK_COHORT_MIN_N = 30

const STAGES: Stage[] = ['D', 'R', 'E', 'G']

export interface ScoreRow {
  score_overall: number
  score_d: number
  score_r: number
  score_e: number
  score_g: number
  bottleneck: Stage
}

export interface GroupStats {
  n: number
  overall: number
  d: number
  r: number
  e: number
  g: number
  /** % de respondentes (0-100) com cada etapa como gargalo. Soma ~100. */
  bottleneckPct: Record<Stage, number>
}

const EMPTY_STATS: GroupStats = {
  n: 0,
  overall: 0,
  d: 0,
  r: 0,
  e: 0,
  g: 0,
  bottleneckPct: { D: 0, R: 0, E: 0, G: 0 },
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((a, b) => a + b, 0) / values.length
}

/** Agrega um grupo de respostas (ja filtradas por hidden=false) em medias. */
export function computeGroupStats(rows: ScoreRow[]): GroupStats {
  if (rows.length === 0) return { ...EMPTY_STATS, bottleneckPct: { ...EMPTY_STATS.bottleneckPct } }

  const bottleneckCount: Record<Stage, number> = { D: 0, R: 0, E: 0, G: 0 }
  for (const r of rows) bottleneckCount[r.bottleneck] += 1

  const bottleneckPct: Record<Stage, number> = { D: 0, R: 0, E: 0, G: 0 }
  for (const stage of STAGES) bottleneckPct[stage] = (bottleneckCount[stage] / rows.length) * 100

  return {
    n: rows.length,
    overall: average(rows.map((r) => r.score_overall)),
    d: average(rows.map((r) => r.score_d)),
    r: average(rows.map((r) => r.score_r)),
    e: average(rows.map((r) => r.score_e)),
    g: average(rows.map((r) => r.score_g)),
    bottleneckPct,
  }
}

export interface Divergence {
  stage: Stage
  /** valor absoluto da diferenca, em pontos (0-10). */
  deltaAbs: number
  /** qual lado tem a nota maior nessa etapa. */
  leader: 'a' | 'b'
}

/** A maior divergencia entre A e B entre as 4 etapas DREG (nao considera overall). */
export function computeDivergence(a: GroupStats, b: GroupStats): Divergence | null {
  if (a.n === 0 || b.n === 0) return null

  const stageValue: Record<Stage, [number, number]> = {
    D: [a.d, b.d],
    R: [a.r, b.r],
    E: [a.e, b.e],
    G: [a.g, b.g],
  }

  let best: Divergence | null = null
  for (const stage of STAGES) {
    const [va, vb] = stageValue[stage]!
    const deltaAbs = Math.abs(va - vb)
    if (!best || deltaAbs > best.deltaAbs) {
      best = { stage, deltaAbs, leader: va >= vb ? 'a' : 'b' }
    }
  }
  return best
}

export function isSmallSample(stats: GroupStats): boolean {
  return stats.n < SMALL_SAMPLE_THRESHOLD
}

export interface SessionMetaLike {
  title: string
  audience_type: string | null
  city: string | null
  event_date: string | null
}

/** Rotulo de exibicao a partir dos metadados: title + audience_type + city + event_date. */
export function formatSessionLabel(session: SessionMetaLike): string {
  const parts = [session.title]
  const meta = [session.audience_type, session.city].filter(Boolean)
  if (meta.length > 0) parts.push(`(${meta.join(', ')})`)
  if (session.event_date) parts.push(formatEventDate(session.event_date))
  return parts.join(' ')
}

export function formatEventDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export { STAGE_NAMES }
