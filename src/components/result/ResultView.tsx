import Link from 'next/link'
import { DregBars } from '@/components/DregBars'
import { formatScore, maturityLabel } from '@/lib/scoring'
import { DIAGNOSIS_COPY, FULL_DIAGNOSIS_URL } from '@/lib/diagnosis-copy'
import type { Stage } from '@/lib/questions'

export interface RoomAverage {
  respondents: number
  overall: number
  d: number
  r: number
  e: number
  g: number
}

export interface ResultViewProps {
  scoreOverall: number
  scoreD: number
  scoreR: number
  scoreE: number
  scoreG: number
  bottleneck: Stage
  emailSent: boolean
  /** null quando a sessao tem poucos respondentes (< 3) - nesse caso a
   * comparacao fica oculta em vez de expor o resultado de 1-2 pessoas. */
  roomAverage?: RoomAverage | null
}

export function ResultView({
  scoreOverall,
  scoreD,
  scoreR,
  scoreE,
  scoreG,
  bottleneck,
  emailSent,
  roomAverage,
}: ResultViewProps) {
  const copy = DIAGNOSIS_COPY[bottleneck]

  return (
    <div className="container-form flex flex-col gap-8 py-10">
      <div className="text-center">
        <p className="mb-2 text-sm font-medium uppercase tracking-wide text-mute">
          Seu diagnóstico DREG
        </p>
        <div className="text-6xl font-extrabold text-brand-vivid tabular-nums">
          {formatScore(scoreOverall)}
          <span className="text-2xl text-mute">/10</span>
        </div>
        <p className="mt-1 text-base font-semibold text-paper">{maturityLabel(scoreOverall)}</p>
        {roomAverage && (
          <p className="mt-2 text-sm text-mute">
            Você <span className="font-semibold text-paper">{formatScore(scoreOverall)}</span> ·
            {' '}sala <span className="font-semibold text-paper">{formatScore(roomAverage.overall)}</span>
            {' '}
            <span className="text-xs">({roomAverage.respondents} respondentes)</span>
          </p>
        )}
      </div>

      <div className="rounded-card border border-ink-line bg-ink-card p-5">
        <DregBars
          scoreD={scoreD}
          scoreR={scoreR}
          scoreE={scoreE}
          scoreG={scoreG}
          bottleneck={bottleneck}
          roomScores={
            roomAverage
              ? { D: roomAverage.d, R: roomAverage.r, E: roomAverage.e, G: roomAverage.g }
              : undefined
          }
        />
      </div>

      <div className="rounded-card border border-brand/40 bg-brand/10 p-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-vivid">
          Gargalo: {copy.title}
        </p>
        <p className="mb-4 text-sm leading-relaxed text-paper/90">{copy.paragraph}</p>
        <p className="mb-2 text-sm font-bold text-paper">Comece por:</p>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-paper/90">
          {copy.recommendations.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </div>

      {emailSent && (
        <p className="text-center text-sm text-mute">
          Enviamos este resultado para o seu e-mail.
        </p>
      )}

      <Link href={FULL_DIAGNOSIS_URL} className="btn-primary w-full" target="_blank">
        Fazer o diagnóstico completo (25 perguntas)
      </Link>
    </div>
  )
}
