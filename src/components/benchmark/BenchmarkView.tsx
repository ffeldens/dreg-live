'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { fetchBenchmarkData, type BenchmarkData, type BenchmarkBucket } from '@/lib/fetch-comparison-data'
import { STAGE_NAMES, isSmallSample } from '@/lib/comparison'
import { formatScore } from '@/lib/scoring'
import { formatEventDate } from '@/lib/comparison'
import { exportBenchmarkPng } from '@/lib/export-png'
import type { Stage } from '@/lib/questions'

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: BenchmarkData }

const STAGES: Stage[] = ['D', 'R', 'E', 'G']

function CutList({ title, buckets, dateMode }: { title: string; buckets: BenchmarkBucket[]; dateMode?: boolean }) {
  if (buckets.length === 0) {
    return (
      <div>
        <p className="mb-2 text-sm font-bold uppercase tracking-wide text-mute">{title}</p>
        <p className="text-xs text-mute">Sem dados suficientes ainda.</p>
      </div>
    )
  }
  return (
    <div>
      <p className="mb-2 text-sm font-bold uppercase tracking-wide text-mute">{title}</p>
      <div className="flex flex-col gap-2">
        {buckets.map((b) => (
          <div key={b.key} className="flex items-center gap-2">
            <span className="w-32 shrink-0 truncate text-xs text-paper/90" title={b.key}>
              {dateMode ? formatEventDate(b.key) : b.key}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink-line">
              <div
                className="h-full rounded-full bg-brand-vivid"
                style={{ width: `${Math.max(2, (b.stats.overall / 10) * 100)}%` }}
              />
            </div>
            <span className="w-14 shrink-0 text-right text-xs font-bold tabular-nums text-paper">
              {formatScore(b.stats.overall)}
            </span>
            <span className="w-16 shrink-0 text-right text-[0.65rem] text-mute">n={b.stats.n}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function BenchmarkView() {
  const router = useRouter()
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const client = getSupabaseBrowserClient()
        const data = await fetchBenchmarkData(client)
        if (!cancelled) setState({ status: 'ready', data })
      } catch (err) {
        console.error('[BenchmarkView] erro ao carregar benchmark:', err)
        if (!cancelled) setState({ status: 'error', message: 'Não foi possível carregar o benchmark.' })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.refresh()
  }

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <p className="text-sm text-mute">Carregando benchmark...</p>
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

  const { data } = state
  const small = isSmallSample(data.overall)

  function handleExport() {
    exportBenchmarkPng(
      {
        n: data.overall.n,
        sessionCount: data.sessionCount,
        overall: data.overall.overall,
        d: data.overall.d,
        r: data.overall.r,
        e: data.overall.e,
        g: data.overall.g,
        cuts: data.byAudienceType.map((b) => ({ key: b.key, n: b.stats.n, overall: b.stats.overall })),
        cutsLabel: 'Por público',
      },
      'dreg-benchmark.png',
    )
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col gap-6 px-5 py-10">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-mute">
            Benchmark acumulado
          </p>
          <h1 className="text-xl font-bold text-paper">Diagnóstico Comercial DREG</h1>
        </div>
        <button onClick={handleLogout} className="text-sm text-mute hover:text-paper">
          Sair
        </button>
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-6 text-center">
        <p className="text-6xl font-extrabold tabular-nums text-brand-vivid">
          {formatScore(data.overall.overall)}
        </p>
        <p className="mt-1 text-sm text-mute">
          {data.sessionCount} sessões · n = {data.overall.n} respondentes
          {small && <span className="ml-1 font-semibold text-brand-vivid">(amostra pequena)</span>}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {STAGES.map((stage) => (
          <div key={stage} className="rounded-card border border-ink-line bg-ink-card p-4 text-center">
            <p className="text-xs font-semibold text-mute">
              {stage} · {STAGE_NAMES[stage]}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-paper">
              {formatScore(data.overall[stage.toLowerCase() as 'd' | 'r' | 'e' | 'g'])}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">
          Distribuição do gargalo (acumulado)
        </p>
        <div className="grid grid-cols-4 gap-3 text-center">
          {STAGES.map((stage) => (
            <div key={stage}>
              <p className="text-2xl font-extrabold tabular-nums text-paper">
                {data.overall.bottleneckPct[stage].toFixed(0)}%
              </p>
              <p className="text-xs text-mute">{stage}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <CutList title="Por público (audience_type)" buckets={data.byAudienceType} />
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <CutList title="Por cidade" buckets={data.byCity} />
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <CutList title="Evolução temporal (por data do evento)" buckets={data.byEventDate} dateMode />
      </div>

      <button onClick={handleExport} className="btn-primary self-center">
        Exportar para slide (PNG)
      </button>
    </div>
  )
}
