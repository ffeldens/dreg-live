'use client'

import { useState } from 'react'
import { maskWhatsapp } from '@/lib/whatsapp'
import { ROLE_OPTIONS } from '@/lib/questions'
import { ProgressBar } from './ProgressBar'

export interface IdentificationValues {
  name: string
  email: string
  whatsapp: string
  company: string
  role: string
  consent: boolean
}

interface Props {
  initial: IdentificationValues
  onSubmit: (values: IdentificationValues) => void
}

export function IdentificationStep({ initial, onSubmit }: Props) {
  const [values, setValues] = useState(initial)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function update<K extends keyof IdentificationValues>(key: K, value: IdentificationValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function validate(): string | null {
    if (values.name.trim().length < 2) return 'Informe seu nome completo.'
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) return 'Informe um e-mail válido.'
    const digits = values.whatsapp.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 11) return 'Informe um WhatsApp válido com DDD.'
    if (values.company.trim().length < 1) return 'Informe o nome da empresa.'
    if (!values.consent) return 'É preciso aceitar o uso dos dados para continuar.'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    const err = validate()
    setError(err)
    if (err) return
    onSubmit(values)
  }

  return (
    <div className="container-form py-8">
      <ProgressBar value={0.05} label="Etapa 1 de 3 · Identificação" />

      <h1 className="mb-1 text-xl font-bold text-paper">Diagnóstico Comercial DREG</h1>
      <p className="mb-6 text-sm text-mute">
        Leva menos de 90 segundos. No final você recebe seu resultado na tela e por e-mail.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div>
          <label className="field-label" htmlFor="name">
            Nome completo
          </label>
          <input
            id="name"
            className="field-input"
            autoComplete="name"
            value={values.name}
            onChange={(e) => update('name', e.target.value)}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="email">
            E-mail corporativo
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            className="field-input"
            autoComplete="email"
            value={values.email}
            onChange={(e) => update('email', e.target.value)}
          />
        </div>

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
          />
        </div>

        <div>
          <label className="field-label" htmlFor="company">
            Empresa
          </label>
          <input
            id="company"
            className="field-input"
            autoComplete="organization"
            value={values.company}
            onChange={(e) => update('company', e.target.value)}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="role">
            Cargo <span className="text-mute">(opcional)</span>
          </label>
          <select
            id="role"
            className="field-input"
            value={values.role}
            onChange={(e) => update('role', e.target.value)}
          >
            <option value="">Selecione...</option>
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-paper/80">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-line bg-ink-card accent-brand-vivid"
            checked={values.consent}
            onChange={(e) => update('consent', e.target.checked)}
          />
          Autorizo o Sales Club a usar meus dados para me enviar o resultado deste diagnóstico e
          conteúdos sobre performance comercial.
        </label>

        {touched && error && <p className="text-sm text-brand-vivid">{error}</p>}

        <button type="submit" className="btn-primary mt-2 w-full">
          Começar diagnóstico
        </button>
      </form>
    </div>
  )
}
