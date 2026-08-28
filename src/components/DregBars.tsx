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
}

const ORDER: Stage[] = ['D', 'R', 'E', 'G']

export function DregBars({ scoreD, scoreR, scoreE, scoreG, bottleneck, blurred }: DregBarsProps) {
  const scores: Record<Stage, number> = { D: scoreD, R: scoreR, E: scoreE, G: scoreG }

  return (
    <div className="flex flex-col gap-3">
      {ORDER.map((stage) => {
        const value = scores[stage]
        const isBottleneck = stage === bottleneck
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
              <span
                className={clsx(
                  'font-bold tabular-nums',
                  isBottleneck ? 'text-brand-vivid' : 'text-paper',
                  blurred && 'blur-md select-none',
                )}
              >
                {formatScore(value)}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-ink-line">
              <div
                className={clsx(
                  'h-full rounded-full transition-all duration-500',
                  isBottleneck ? 'bg-brand-vivid' : 'bg-brand',
                  blurred && 'blur-md',
                )}
                style={{ width: `${Math.max(3, (value / 10) * 100)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
