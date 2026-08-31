'use client'

import { useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { ResultView, type RoomAverage } from './ResultView'
import type { Stage } from '@/lib/questions'

const MIN_RESPONDENTS_FOR_ROOM_AVERAGE = 3

interface ResponseRow {
  id: string
  session_id: string
  score_overall: number
  score_d: number
  score_r: number
  score_e: number
  score_g: number
  bottleneck: Stage
  email_sent: boolean
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: ResponseRow; roomAverage: RoomAverage | null }

/** Media da sala (mesma sessao), lida da mesma fonte anonima que o telao
 * (`responses` via chave anon) - sem nenhum dado pessoal envolvido. Se a
 * sessao tiver poucos respondentes, oculta a comparacao (evita expor o
 * resultado de 1-2 pessoas disfarcado de "media da sala"). */
async function fetchRoomAverage(sessionId: string, excludeId: string): Promise<RoomAverage | null> {
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase
    .from('responses')
    .select('score_overall, score_d, score_r, score_e, score_g')
    .eq('session_id', sessionId)
    .eq('hidden', false)

  if (error || !data || data.length < MIN_RESPONDENTS_FOR_ROOM_AVERAGE) return null

  const avg = (key: keyof (typeof data)[number]) =>
    data.reduce((sum, r) => sum + Number(r[key]), 0) / data.length

  return {
    respondents: data.length,
    overall: avg('score_overall'),
    d: avg('score_d'),
    r: avg('score_r'),
    e: avg('score_e'),
    g: avg('score_g'),
  }
}

export function ResultLoader({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const supabase = getSupabaseBrowserClient()
        const { data, error } = await supabase
          .from('responses')
          .select(
            'id, session_id, score_overall, score_d, score_r, score_e, score_g, bottleneck, email_sent',
          )
          .eq('id', id)
          .maybeSingle()

        if (cancelled) return

        if (error || !data) {
          setState({ status: 'error', message: 'Não encontramos esse resultado.' })
          return
        }

        const responseData = data as ResponseRow
        const roomAverage = await fetchRoomAverage(responseData.session_id, responseData.id)
        if (cancelled) return

        setState({ status: 'ready', data: responseData, roomAverage })
      } catch {
        if (!cancelled) {
          setState({
            status: 'error',
            message: 'Não foi possível carregar o resultado agora. Tente novamente.',
          })
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [id])

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-mute">Carregando seu resultado...</p>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="container-form flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-base font-semibold text-paper">{state.message}</p>
      </div>
    )
  }

  const { data, roomAverage } = state
  return (
    <ResultView
      scoreOverall={data.score_overall}
      scoreD={data.score_d}
      scoreR={data.score_r}
      scoreE={data.score_e}
      scoreG={data.score_g}
      bottleneck={data.bottleneck}
      emailSent={data.email_sent}
      roomAverage={roomAverage}
    />
  )
}
