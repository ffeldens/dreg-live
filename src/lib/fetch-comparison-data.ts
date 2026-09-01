'use client'

import type { SupabaseClient } from '@supabase/supabase-js'
import { computeGroupStats, BENCHMARK_COHORT_MIN_N, type GroupStats, type ScoreRow } from './comparison'
import type { DregSession } from './session'

const RESPONSE_COLUMNS = 'score_overall,score_d,score_r,score_e,score_g,bottleneck'

export interface SessionWithStats {
  session: DregSession
  stats: GroupStats
}

/** Busca uma sessao pelo slug + as medias de suas respostas visiveis. */
export async function fetchSessionWithStats(
  client: SupabaseClient,
  slug: string,
): Promise<SessionWithStats | null> {
  const { data: session, error: sessionError } = await client
    .from('sessions')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (sessionError || !session) return null

  const { data: rows, error: rowsError } = await client
    .from('responses')
    .select(RESPONSE_COLUMNS)
    .eq('session_id', session.id)
    .eq('hidden', false)

  if (rowsError) throw rowsError

  return { session: session as DregSession, stats: computeGroupStats((rows ?? []) as ScoreRow[]) }
}

interface BenchmarkRow extends ScoreRow {
  sessions: {
    audience_type: string | null
    city: string | null
    event_date: string | null
  } | null
}

export interface BenchmarkBucket {
  key: string
  stats: GroupStats
}

export interface BenchmarkData {
  overall: GroupStats
  sessionCount: number
  byAudienceType: BenchmarkBucket[]
  byCity: BenchmarkBucket[]
  /** ordenado cronologicamente - evolucao temporal. */
  byEventDate: BenchmarkBucket[]
}

/** Todas as respostas visiveis de sessoes com in_benchmark=true, com os
 * metadados da sessao embutidos via join (RLS/anon liberado nas duas
 * tabelas - nenhum dado pessoal envolvido). */
async function fetchBenchmarkRows(client: SupabaseClient): Promise<BenchmarkRow[]> {
  const { data, error } = await client
    .from('responses')
    .select(`${RESPONSE_COLUMNS},sessions!inner(audience_type,city,event_date,in_benchmark)`)
    .eq('hidden', false)
    .eq('sessions.in_benchmark', true)

  if (error) throw error
  return (data ?? []) as unknown as BenchmarkRow[]
}

function groupBy(rows: BenchmarkRow[], keyFn: (row: BenchmarkRow) => string | null): BenchmarkBucket[] {
  const buckets = new Map<string, ScoreRow[]>()
  for (const row of rows) {
    const key = keyFn(row)
    if (!key) continue
    const list = buckets.get(key) ?? []
    list.push(row)
    buckets.set(key, list)
  }
  return Array.from(buckets.entries())
    .map(([key, groupRows]) => ({ key, stats: computeGroupStats(groupRows) }))
    .sort((a, b) => b.stats.n - a.stats.n)
}

/** Agregado completo do benchmark (todas as sessoes marcadas in_benchmark). */
export async function fetchBenchmarkData(client: SupabaseClient): Promise<BenchmarkData> {
  const rows = await fetchBenchmarkRows(client)

  const { count: sessionCount } = await client
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('in_benchmark', true)

  const byEventDate = groupBy(rows, (r) => r.sessions?.event_date ?? null).sort((a, b) =>
    a.key.localeCompare(b.key),
  )

  return {
    overall: computeGroupStats(rows),
    sessionCount: sessionCount ?? 0,
    byAudienceType: groupBy(rows, (r) => r.sessions?.audience_type ?? null),
    byCity: groupBy(rows, (r) => r.sessions?.city ?? null),
    byEventDate,
  }
}

export interface BenchmarkSide {
  stats: GroupStats
  label: string
  usedCohort: boolean
}

/** O "lado B" quando /comparar compara uma sessao contra o benchmark: usa
 * o corte por audience_type da sessao A quando esse corte tem n >= 30,
 * senao cai pro geral - e sempre diz qual foi usado.
 *
 * Decisao: o acumulado inclui a propria sessao A (benchmark = "tudo o
 * que ja foi coletado", literal). Nao excluimos pra manter a semantica
 * simples e por a exclusao nao ter sido pedida na spec. */
export async function fetchBenchmarkSideForSession(
  client: SupabaseClient,
  sessionA: DregSession,
): Promise<BenchmarkSide> {
  const data = await fetchBenchmarkData(client)

  if (sessionA.audience_type) {
    const cohort = data.byAudienceType.find((b) => b.key === sessionA.audience_type)
    if (cohort && cohort.stats.n >= BENCHMARK_COHORT_MIN_N) {
      return {
        stats: cohort.stats,
        label: `Benchmark · ${sessionA.audience_type} (n=${cohort.stats.n})`,
        usedCohort: true,
      }
    }
  }

  return {
    stats: data.overall,
    label: `Benchmark geral (${data.sessionCount} sessões, n=${data.overall.n})`,
    usedCohort: false,
  }
}
