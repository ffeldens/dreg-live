'use client'

import { useEffect, useState } from 'react'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { ResultView } from './ResultView'
import type { Stage } from '@/lib/questions'

interface ResponseRow {
  id: string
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
  | { status: 'ready'; data: ResponseRow }

export function ResultLoader({ id }: { id: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const supabase = getSupabaseBrowserClient()
        const { data, error } = await supabase
          .from('responses')
          .select('id, score_overall, score_d, score_r, score_e, score_g, bottleneck, email_sent')
          .eq('id', id)
          .maybeSingle()

        if (cancelled) return

        if (error || !data) {
          setState({ status: 'error', message: 'Não encontramos esse resultado.' })
          return
        }

        setState({ status: 'ready', data: data as ResponseRow })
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

  const { data } = state
  return (
    <ResultView
      scoreOverall={data.score_overall}
      scoreD={data.score_d}
      scoreR={data.score_r}
      scoreE={data.score_e}
      scoreG={data.score_g}
      bottleneck={data.bottleneck}
      emailSent={data.email_sent}
    />
  )
}
