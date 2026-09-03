'use client'

import { useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { getActiveSession, type DregSession } from '@/lib/session'
import { useLiveResponses } from '@/lib/use-live-responses'
import { computeLiveAggregate } from '@/lib/live-aggregate'
import { formatScore } from '@/lib/scoring'
import { STAGE_NAMES } from '@/lib/questions'
import { DregBars } from '@/components/DregBars'
import { AnimatedNumber } from './AnimatedNumber'
import { QRBlock } from './QRBlock'
import { ZeroState } from './ZeroState'
import { QuestionRankingList } from './QuestionRankingList'
import { WordCloudPanel } from './WordCloudPanel'

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || 'https://diagnostico.mudacao.com.br'
}

export function LiveBoard() {
  const [session, setSession] = useState<DregSession | null | 'loading'>('loading')
  const [blurred, setBlurred] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const supabase = getSupabaseBrowserClient()
        const s = await getActiveSession(supabase)
        if (!cancelled) setSession(s)
      } catch (err) {
        console.error('[LiveBoard] erro ao carregar sessao:', err)
        if (!cancelled) setSession(null)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const sessionId = session && session !== 'loading' ? session.id : null
  const { rows, connected, refetch } = useLiveResponses(sessionId)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const key = e.key.toLowerCase()
      if (key === 'b') {
        setBlurred((v) => !v)
      } else if (key === 'f') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {})
        } else {
          document.exitFullscreen().catch(() => {})
        }
      } else if (key === 'r') {
        refetch()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [refetch])

  if (session === 'loading') {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-ink">
        <p className="text-mute">Carregando telão...</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 bg-ink text-center">
        <p className="text-2xl font-bold text-paper">Nenhuma sessão ativa</p>
        <p className="text-mute">Crie e selecione uma sessão em /admin.</p>
      </div>
    )
  }

  const formUrl = siteUrl()
  const aggregate = computeLiveAggregate(rows)

  if (aggregate.respondents === 0) {
    return <ZeroState url={formUrl} title={session.title} />
  }

  return (
    <div className="grid h-[100dvh] w-full grid-rows-[auto_1fr] overflow-hidden bg-ink px-[clamp(1rem,2vw,2.5rem)] py-[clamp(0.75rem,1.5vw,1.5rem)]">
      <header className="flex items-center justify-between pb-[clamp(0.5rem,1vw,1rem)]">
        <p className="text-[clamp(1rem,1.6vw,1.5rem)] font-bold uppercase tracking-wide text-paper">
          {session.title} <span className="text-mute">· Diagnóstico DREG</span>
        </p>
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-brand-vivid animate-pulse'}`}
          />
          <span className="text-[clamp(0.8rem,1vw,1rem)] font-semibold text-paper/80">
            {connected ? 'AO VIVO' : 'RECONECTANDO...'}
          </span>
        </div>
      </header>

      <div className="grid min-h-0 grid-cols-[1.1fr_1.4fr_1fr] gap-[clamp(1rem,1.5vw,2rem)]">
        {/* Coluna 1: contador + nota geral + DREG + QR */}
        <section className="flex min-h-0 flex-col justify-between rounded-card border border-ink-line bg-ink-card p-[clamp(1rem,1.4vw,1.75rem)]">
          <div>
            <p className="text-[clamp(0.75rem,1vw,0.95rem)] font-semibold uppercase tracking-wide text-mute">
              Respondentes
            </p>
            <AnimatedNumber
              value={aggregate.respondents}
              className="block text-[clamp(2.5rem,5vw,4.5rem)] font-extrabold leading-none text-paper"
            />

            <p className="mt-[clamp(0.75rem,1.2vw,1.25rem)] text-[clamp(0.75rem,1vw,0.95rem)] font-semibold uppercase tracking-wide text-mute">
              Nota geral
            </p>
            <p
              className={`text-[clamp(2rem,4vw,3.5rem)] font-extrabold leading-none text-brand-vivid ${blurred ? 'blur-md select-none' : ''}`}
            >
              {formatScore(aggregate.overall)}
            </p>
          </div>

          <div className="my-[clamp(0.75rem,1.2vw,1.25rem)]">
            <DregBars
              scoreD={aggregate.d}
              scoreR={aggregate.r}
              scoreE={aggregate.e}
              scoreG={aggregate.g}
              bottleneck={aggregate.bottleneck}
              blurred={blurred}
            />
          </div>

          <QRBlock url={formUrl} size={100} />
        </section>

        {/* Coluna 2: ranking das perguntas + gargalo da sala */}
        <section className="flex min-h-0 flex-col rounded-card border border-ink-line bg-ink-card p-[clamp(1rem,1.4vw,1.75rem)]">
          <p className="mb-[clamp(0.5rem,1vw,1rem)] text-[clamp(0.85rem,1.2vw,1.1rem)] font-bold uppercase tracking-wide text-paper">
            Onde a sala trava <span className="font-normal text-mute">(pior → melhor)</span>
          </p>
          <div className="min-h-0 flex-1 overflow-hidden">
            <QuestionRankingList entries={aggregate.questionRanking} blurred={blurred} />
          </div>
          <div className="mt-[clamp(0.75rem,1vw,1.25rem)] rounded-lg border border-brand/40 bg-brand/10 px-4 py-3 text-center">
            <p className="text-[clamp(0.85rem,1.1vw,1.1rem)] font-bold text-brand-vivid">
              Gargalo da sala: {STAGE_NAMES[aggregate.bottleneck].toUpperCase()}
            </p>
          </div>
        </section>

        {/* Coluna 3: nuvem de palavras */}
        <section className="flex min-h-0 flex-col rounded-card border border-ink-line bg-ink-card p-[clamp(1rem,1.4vw,1.75rem)]">
          <p className="mb-[clamp(0.5rem,1vw,1rem)] text-[clamp(0.85rem,1.2vw,1.1rem)] font-bold uppercase tracking-wide text-paper">
            O que vocês estão dizendo
          </p>
          <div className="min-h-0 flex-1">
            <WordCloudPanel openAnswers={aggregate.openAnswers} />
          </div>
        </section>
      </div>
    </div>
  )
}
