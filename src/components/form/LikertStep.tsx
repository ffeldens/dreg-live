'use client'

import { QUESTIONS, LIKERT_LABELS, STAGE_NAMES } from '@/lib/questions'
import { ProgressBar } from './ProgressBar'
import clsx from 'clsx'

interface Props {
  index: number // 0-9
  value: number | undefined
  onAnswer: (value: number) => void
  onBack: () => void
}

const SCALE = [1, 2, 3, 4, 5] as const

export function LikertStep({ index, value, onAnswer, onBack }: Props) {
  const question = QUESTIONS[index]!
  const canGoBack = index > 0

  return (
    <div className="container-form flex min-h-[100dvh] flex-col py-8">
      <ProgressBar value={(index + 1) / 10} label={`Etapa 2 de 3 · Pergunta ${index + 1}/10`} />

      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-brand-vivid">
        {question.stage} · {STAGE_NAMES[question.stage]}
      </p>

      <p className="mb-1 text-sm text-mute">
        O quanto cada afirmação abaixo descreve a realidade da sua operação comercial hoje?
      </p>
      <h2 className="mb-6 text-lg font-semibold leading-snug text-paper">{question.statement}</h2>

      <div className="flex flex-1 flex-col justify-center gap-3">
        {SCALE.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onAnswer(v)}
            className={clsx(
              'flex min-h-[56px] w-full items-center gap-3 rounded-cta border px-4 py-3 text-left transition-colors',
              value === v
                ? 'border-brand-vivid bg-brand/20'
                : 'border-ink-line bg-ink-card hover:border-brand/50',
            )}
          >
            <span
              className={clsx(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                value === v ? 'bg-brand-vivid text-paper-pure' : 'bg-ink-line text-paper/80',
              )}
            >
              {v}
            </span>
            <span className="text-sm text-paper/90">{LIKERT_LABELS[v]}</span>
          </button>
        ))}
      </div>

      {canGoBack && (
        <button
          type="button"
          onClick={onBack}
          className="mt-6 self-start text-sm font-medium text-mute hover:text-paper"
        >
          ← Voltar
        </button>
      )}
    </div>
  )
}
