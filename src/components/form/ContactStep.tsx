'use client'

import { useState } from 'react'
import { maskWhatsapp } from '@/lib/whatsapp'
import { ProgressBar } from './ProgressBar'

export type SubmitStatus = 'idle' | 'sending' | 'failed'

export interface ContactValues {
  whatsapp: string
  email: string
  consent: boolean
}

interface Props {
  initial: ContactValues
  status: SubmitStatus
  /** numero da tentativa atual (0-based) enquanto status === 'sending'. */
  attempt: number
  errorMessage: string | null
  onSubmit: (values: ContactValues) => void
  onBack: () => void
}

/** Etapa final do formulario (fluxo 10 Likert -> aberta -> contato): so
 * pede o essencial para entregar o resultado - nome/empresa/cargo saem
 * (ver supabase/migrations/0003_form_flow_contact_last.sql). Aqui e onde
 * o envio final de fato acontece (ver FormFlow.handleContactSubmit). */
export function ContactStep({ initial, status, attempt, errorMessage, onSubmit, onBack }: Props) {
  const [values, setValues] = useState(initial)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sending = status === 'sending'

  function update<K extends keyof ContactValues>(key: K, value: ContactValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function validate(): string | null {
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) return 'Informe um e-mail válido.'
    const digits = values.whatsapp.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 11) return 'Informe um WhatsApp válido com DDD.'
    if (!values.consent) return 'É preciso aceitar o uso dos dados para continuar.'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    const err = validate()
    setError(err)
    if (err || sending) return
    onSubmit(values)
  }

  return (
    <div className="container-form flex min-h-[100dvh] flex-col py-8">
      <ProgressBar value={0.97} label="Etapa 3 de 3 · Receber o resultado" />

      <h1 className="mb-1 text-xl font-bold text-paper">Quase lá</h1>
      <p className="mb-6 text-sm text-mute">
        Informe seu WhatsApp e e-mail para receber o resultado agora.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4">
        <div>
          <label className="field-label" htmlFor="whatsapp">
            WhatsApp
          </label>
          <input
            id="whatsapp"
            type="tel"
            inputMode="numeric"
            className="field-input"
            placeholder="(00) 00000-0000"
            autoComplete="tel"
            value={values.whatsapp}
            onChange={(e) => update('whatsapp', maskWhatsapp(e.target.value))}
            disabled={sending}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="email">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            className="field-input"
            autoComplete="email"
            value={values.email}
            onChange={(e) => update('email', e.target.value)}
            disabled={sending}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-paper/80">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-line bg-ink-card accent-brand-vivid"
            checked={values.consent}
            onChange={(e) => update('consent', e.target.checked)}
            disabled={sending}
          />
          Autorizo o Sales Club a usar meus dados para me enviar o resultado deste diagnóstico e
          conteúdos sobre performance comercial.
        </label>

        {touched && error && <p className="text-sm text-brand-vivid">{error}</p>}

        {sending && (
          <div className="rounded-lg border border-brand/40 bg-brand/10 px-4 py-3 text-center">
            <p className="text-sm font-semibold text-paper">
              {attempt === 0 ? 'Enviando...' : `Tentando de novo (${attempt}/3)...`}
            </p>
            <p className="mt-0.5 text-xs text-paper/70">Não feche nem atualize a página.</p>
          </div>
        )}

        {status === 'failed' && errorMessage && (
          <p className="text-sm text-brand-vivid">{errorMessage}</p>
        )}

        <div className="mt-auto flex flex-col gap-3 pt-6">
          <button type="submit" className="btn-primary w-full" disabled={sending}>
            {sending ? 'Enviando...' : status === 'failed' ? 'Tentar novamente' : 'Ver meu diagnóstico'}
          </button>
          <button
            type="button"
            onClick={onBack}
            disabled={sending}
            className="self-center text-sm font-medium text-mute hover:text-paper"
          >
            ← Voltar
          </button>
        </div>
      </form>
    </div>
  )
}
