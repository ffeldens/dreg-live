'use client'

import { useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import {
  fetchSessionWithStats,
  fetchBenchmarkSideForSession,
  type SessionWithStats,
  type BenchmarkSide,
} from '@/lib/fetch-comparison-data'
import {
  computeDivergence,
  isSmallSample,
  formatSessionLabel,
  STAGE_NAMES,
  type GroupStats,
} from '@/lib/comparison'
import { formatScore } from '@/lib/scoring'
import { exportComparisonPng } from '@/lib/export-png'
import type { Stage } from '@/lib/questions'

interface Side {
  label: string
  stats: GroupStats
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; a: Side; b: Side }

const STAGES: Stage[] = ['D', 'R', 'E', 'G']

function PairedBar({ label, valueA, valueB }: { label: string; valueA: number; valueB: number }) {
  return (
    <div className="mb-4">
      <p className="mb-1 text-sm font-semibold text-paper">{label}</p>
      <div className="flex items-center gap-2">
        <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums text-brand-vivid">
          {formatScore(valueA)}
        </span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink-line">
          <div
            className="h-full rounded-full bg-brand-vivid"
            style={{ width: `${Math.max(2, (valueA / 10) * 100)}%` }}
          />
        </div>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums text-paper">
          {formatScore(valueB)}
        </span>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-ink-line">
          <div
            className="h-full rounded-full bg-paper/60"
            style={{ width: `${Math.max(2, (valueB / 10) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  )
}

export function CompareView({ slugA, slugB }: { slugA: string | null; slugB: string | null }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!slugA || !slugB) {
        setState({ status: 'error', message: 'Use /comparar?a=<slug>&b=<slug|benchmark>.' })
        return
      }

      try {
        const client = getSupabaseBrowserClient()
        const sideAResult = await fetchSessionWithStats(client, slugA)
        if (cancelled) return
        if (!sideAResult) {
          setState({ status: 'error', message: `Sessão "${slugA}" não encontrada.` })
          return
        }

        let sideB: Side
        if (slugB === 'benchmark') {
          const benchmarkSide: BenchmarkSide = await fetchBenchmarkSideForSession(
            client,
            sideAResult.session,
          )
          sideB = { label: benchmarkSide.label, stats: benchmarkSide.stats }
        } else {
          const sideBResult: SessionWithStats | null = await fetchSessionWithStats(client, slugB)
          if (cancelled) return
          if (!sideBResult) {
            setState({ status: 'error', message: `Sessão "${slugB}" não encontrada.` })
            return
          }
          sideB = { label: formatSessionLabel(sideBResult.session), stats: sideBResult.stats }
        }

        if (cancelled) return
        setState({
          status: 'ready',
          a: { label: formatSessionLabel(sideAResult.session), stats: sideAResult.stats },
          b: sideB,
        })
      } catch (err) {
        console.error('[CompareView] erro ao carregar comparativo:', err)
        if (!cancelled) {
          setState({ status: 'error', message: 'Não foi possível carregar o comparativo agora.' })
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [slugA, slugB])

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <p className="text-sm text-mute">Carregando comparativo...</p>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="container-form flex min-h-[100dvh] flex-col items-center justify-center gap-3 py-8 text-center">
        <p className="text-base font-semibold text-paper">{state.message}</p>
      </div>
    )
  }

  const { a, b } = state
  const divergence = computeDivergence(a.stats, b.stats)
  const smallA = isSmallSample(a.stats)
  const smallB = isSmallSample(b.stats)

  const divergenceText = divergence
    ? `Maior divergência: ${STAGE_NAMES[divergence.stage]} — ${
        divergence.leader === 'a' ? a.label : b.label
      } está ${formatScore(divergence.deltaAbs)} pontos à frente.`
    : null

  function handleExport() {
    exportComparisonPng(
      {
        side: { label: a.label, n: a.stats.n, overall: a.stats.overall, d: a.stats.d, r: a.stats.r, e: a.stats.e, g: a.stats.g, smallSample: smallA },
        other: { label: b.label, n: b.stats.n, overall: b.stats.overall, d: b.stats.d, r: b.stats.r, e: b.stats.e, g: b.stats.g, smallSample: smallB },
        divergenceText,
      },
      `dreg-comparativo-${slugA}-vs-${slugB}.png`,
    )
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col gap-6 px-5 py-10">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-mute">Comparativo</p>
        <h1 className="text-xl font-bold text-paper">Onde os dois grupos divergem</h1>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {[a, b].map((side, i) => (
          <div key={i} className="rounded-card border border-ink-line bg-ink-card p-4 text-center">
            <p className="mb-1 truncate text-xs font-semibold text-mute" title={side.label}>
              {side.label}
            </p>
            <p
              className={`text-4xl font-extrabold tabular-nums ${i === 0 ? 'text-brand-vivid' : 'text-paper'}`}
            >
              {formatScore(side.stats.overall)}
            </p>
            <p className="text-xs text-mute">
              n = {side.stats.n}
              {(i === 0 ? smallA : smallB) && (
                <span className="ml-1 font-semibold text-brand-vivid">amostra pequena</span>
              )}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        {STAGES.map((stage) => (
          <PairedBar
            key={stage}
            label={`${stage} · ${STAGE_NAMES[stage]}`}
            valueA={a.stats[stage.toLowerCase() as 'd' | 'r' | 'e' | 'g']}
            valueB={b.stats[stage.toLowerCase() as 'd' | 'r' | 'e' | 'g']}
          />
        ))}
      </div>

      {divergenceText && (
        <div className="rounded-card border border-brand/40 bg-brand/10 p-4 text-center">
          <p className="text-sm font-semibold text-brand-vivid">{divergenceText}</p>
        </div>
      )}

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">
          Distribuição do gargalo
        </p>
        <div className="grid grid-cols-2 gap-6">
          {[a, b].map((side, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              {STAGES.map((stage) => (
                <div key={stage} className="flex items-center justify-between text-xs">
                  <span className="text-paper/80">{stage}</span>
                  <span className="font-semibold tabular-nums text-paper">
                    {side.stats.bottleneckPct[stage].toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <button onClick={handleExport} className="btn-primary self-center">
        Exportar para slide (PNG)
      </button>
    </div>
  )
}
