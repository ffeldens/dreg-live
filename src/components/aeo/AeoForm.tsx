'use client'

import { useState } from 'react'
import { maskWhatsapp, unmaskDigits } from '@/lib/whatsapp'
import { captureUtm, readUtm } from '@/lib/aeo/utm-client'
import { trackMeta } from '@/lib/aeo/meta-pixel'

type Status = 'idle' | 'sending' | 'done' | 'error'

export function AeoForm({ premium = false, embedded = false }: { premium?: boolean; embedded?: boolean }) {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [whatsapp, setWhatsapp] = useState('')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (status === 'sending') return
    const fd = new FormData(e.currentTarget)
    captureUtm() // cobre quem chegou direto na rota do form com utm na URL
    const payload = {
      name: String(fd.get('name') ?? ''),
      company: String(fd.get('company') ?? ''),
      email: String(fd.get('email') ?? ''),
      whatsapp: unmaskDigits(whatsapp),
      siteUrl: String(fd.get('siteUrl') ?? ''),
      competitorUrl: String(fd.get('competitorUrl') ?? ''),
      lgpd: fd.get('lgpd') === 'on',
      website: String(fd.get('website') ?? ''),
      utm: readUtm(),
    }
    if (payload.whatsapp.length < 10 || payload.whatsapp.length > 11) {
      setError('Informe um WhatsApp válido com DDD.')
      setStatus('error')
      return
    }
    if (!payload.lgpd) {
      setError('É preciso aceitar o contato para receber o relatório.')
      setStatus('error')
      return
    }
    setStatus('sending')
    setError(null)
    try {
      const res = await fetch('/api/aeo-geo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        setError(data.error ?? 'Algo deu errado. Tente novamente.')
        setStatus('error')
        return
      }
      trackMeta('Lead')
      setStatus('done')
    } catch {
      setError('Sem conexão. Tente novamente.')
      setStatus('error')
    }
  }

  if (status === 'done') {
    return (
      <div className={embedded ? 'mx-auto w-full max-w-md py-8 text-center' : 'container-form flex min-h-[100dvh] flex-col justify-center py-8 text-center'}>
        <h1 className="mb-2 text-2xl font-bold text-paper">Relatório sendo gerado</h1>
        <p className="mb-6 text-sm text-mute">Chega no seu e-mail em instantes. Confira também a caixa de spam.</p>
        {premium && (
          <a className="btn-secondary" href="/aeo-geo/premium">
            Quer ver o que as IAs realmente respondem? Conheça o relatório Premium
          </a>
        )}
      </div>
    )
  }

  const sending = status === 'sending'
  return (
    <div className={embedded ? 'mx-auto flex w-full max-w-md flex-col' : 'container-form flex min-h-[100dvh] flex-col py-8'}>
      {embedded ? (
        <h2 className="mb-1 text-xl font-bold text-paper-pure">Descubra se o seu site está pronto para as IAs</h2>
      ) : (
        <>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-brand-vivid">Sales Club</p>
          <h1 className="mb-1 text-xl font-bold text-paper">Seu site é visto pelas IAs?</h1>
        </>
      )}
      <p className="mb-6 text-sm text-mute">
        Avaliação preliminar de AEO e GEO do seu site, comparada à de um concorrente. O relatório chega por e-mail.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4">
        <Field id="name" label="Seu nome" autoComplete="name" disabled={sending} />
        <Field id="company" label="Sua empresa" autoComplete="organization" disabled={sending} />
        <Field id="email" label="Seu e-mail" type="email" autoComplete="email" disabled={sending} />
        <div>
          <label className="field-label" htmlFor="whatsapp">
            Seu WhatsApp
          </label>
          <input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            inputMode="numeric"
            required
            className="field-input"
            placeholder="(00) 00000-0000"
            autoComplete="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))}
            disabled={sending}
          />
        </div>
        <Field id="siteUrl" label="URL do seu site" placeholder="seusite.com.br" inputMode="url" disabled={sending} />
        <Field id="competitorUrl" label="URL de um concorrente" placeholder="concorrente.com.br" inputMode="url" disabled={sending} />

        {/* honeypot: invisivel para humanos */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <label className="flex items-start gap-3 text-sm text-paper/90">
          <input type="checkbox" name="lgpd" className="mt-1 h-4 w-4 accent-[#AF0002]" disabled={sending} />
          <span>Autorizo o Sales Club a entrar em contato comigo sobre este relatório, conforme a LGPD.</span>
        </label>

        {error && (
          <p role="alert" className="text-sm text-brand-vivid">
            {error}
          </p>
        )}

        <button type="submit" className="btn-primary mt-auto" disabled={sending}>
          {sending ? 'Analisando os dois sites, isso leva alguns segundos...' : 'Gerar meu relatório'}
        </button>
      </form>
      {premium && (
        <p className="mt-6 text-center text-xs text-mute">
          Quer medir o que as IAs realmente respondem sobre sua empresa?{' '}
          <a className="underline" href="/aeo-geo/premium">Conheça o relatório Premium</a>
        </p>
      )}
    </div>
  )
}

function Field({
  id,
  label,
  type = 'text',
  ...rest
}: { id: string; label: string; type?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input id={id} name={id} type={type} required className="field-input" {...rest} />
    </div>
  )
}
