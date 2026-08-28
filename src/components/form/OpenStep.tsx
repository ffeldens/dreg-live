'use client'

import { useState } from 'react'
import { OPEN_QUESTION } from '@/lib/questions'
import { ProgressBar } from './ProgressBar'

interface Props {
  initial: string
  submitting: boolean
  errorMessage: string | null
  onSubmit: (openAnswer: string) => void
  onBack: () => void
}

export function OpenStep({ initial, submitting, errorMessage, onSubmit, onBack }: Props) {
  const [value, setValue] = useState(initial)
  const [touched, setTouched] = useState(false)

  const trimmed = value.trim()
  const valid = trimmed.length >= OPEN_QUESTION.minLength && trimmed.length <= OPEN_QUESTION.maxLength

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (!valid || submitting) return
    onSubmit(trimmed)
  }

  return (
    <div className="container-form flex min-h-[100dvh] flex-col py-8">
      <ProgressBar value={0.97} label="Etapa 3 de 3 · Última pergunta" />

      <h2 className="mb-3 text-lg font-semibold leading-snug text-paper">{OPEN_QUESTION.prompt}</h2>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
        <textarea
          className="field-input min-h-[140px] flex-none resize-none"
          placeholder={OPEN_QUESTION.placeholder}
          maxLength={OPEN_QUESTION.maxLength}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
        <div className="mt-1.5 flex justify-end text-xs text-mute">
          {value.length}/{OPEN_QUESTION.maxLength}
        </div>

        {touched && !valid && (
          <p className="mt-2 text-sm text-brand-vivid">Escreva pelo menos alguns caracteres.</p>
        )}
        {errorMessage && <p className="mt-2 text-sm text-brand-vivid">{errorMessage}</p>}

        <div className="mt-auto flex flex-col gap-3 pt-6">
          <button type="submit" className="btn-primary w-full" disabled={submitting}>
            {submitting ? 'Enviando...' : 'Ver meu diagnóstico'}
          </button>
          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="self-center text-sm font-medium text-mute hover:text-paper"
          >
            ← Voltar
          </button>
        </div>
      </form>
    </div>
  )
}
