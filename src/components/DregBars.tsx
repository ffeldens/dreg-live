import { STAGE_NAMES, type Stage } from '@/lib/questions'
import { formatScore } from '@/lib/scoring'
import clsx from 'clsx'

export interface DregBarsProps {
  scoreD: number
  scoreR: number
  scoreE: number
  scoreG: number
  bottleneck: Stage
  blurred?: boolean
  /** Media da sala (mesma sessao) por etapa - exibe "sala X,X" e um
   * marcador na barra, para comparacao no resultado individual. */
  roomScores?: Record<Stage, number>
}

const ORDER: Stage[] = ['D', 'R', 'E', 'G']

export function DregBars({
  scoreD,
  scoreR,
  scoreE,
  scoreG,
  bottleneck,
  blurred,
  roomScores,
}: DregBarsProps) {
  const scores: Record<Stage, number> = { D: scoreD, R: scoreR, E: scoreE, G: scoreG }

  return (
    <div className="flex flex-col gap-3">
      {ORDER.map((stage) => {
        const value = scores[stage]
        const isBottleneck = stage === bottleneck
        const roomValue = roomScores?.[stage]
        return (
          <div key={stage}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span
                className={clsx(
                  'font-semibold',
                  isBottleneck ? 'text-brand-vivid' : 'text-paper/90',
                )}
              >
                {stage} · {STAGE_NAMES[stage]}
              </span>
              <span className="flex items-baseline gap-2">
                <span
                  className={clsx(
                    'font-bold tabular-nums',
                    isBottleneck ? 'text-brand-vivid' : 'text-paper',
                    blurred && 'blur-md select-none',
                  )}
                >
                  {formatScore(value)}
                </span>
                {roomValue !== undefined && (
                  <span className="text-xs font-medium text-mute tabular-nums">
                    sala {formatScore(roomValue)}
                  </span>
                )}
              </span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-ink-line">
              <div
                className={clsx(
                  'h-full rounded-full transition-all duration-500',
                  isBottleneck ? 'bg-brand-vivid' : 'bg-brand',
                  blurred && 'blur-md',
                )}
                style={{ width: `${Math.max(3, (value / 10) * 100)}%` }}
              />
              {roomValue !== undefined && (
                <div
                  className="absolute top-0 h-full w-0.5 bg-paper/70"
                  style={{ left: `${Math.min(99, Math.max(1, (roomValue / 10) * 100))}%` }}
                  title={`Média da sala: ${formatScore(roomValue)}`}
                />
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
