'use client'

import { useState } from 'react'
import { maskWhatsapp, unmaskDigits } from '@/lib/whatsapp'
import { captureUtm, readUtm } from '@/lib/aeo/utm-client'
import { trackMeta } from '@/lib/aeo/meta-pixel'
import { lgpdText } from '@/lib/aeo/brand'

type Status = 'idle' | 'sending' | 'done' | 'error'

/**
 * Formulario do teste gratis da Veja-IA em 2 etapas, no mesmo cartao.
 * Etapa 1: site + concorrente. Etapa 2: nome, empresa, e-mail, WhatsApp (opcional) e LGPD.
 * O payload e o mesmo de /api/aeo-geo (whatsapp pode ir vazio so na marca Veja-IA).
 */
export function LeadForm({ premium = false }: { premium?: boolean }) {
  const [step, setStep] = useState<1 | 2>(1)
  const [siteUrl, setSiteUrl] = useState('')
  const [competitorUrl, setCompetitorUrl] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const sending = status === 'sending'

  function goStep2(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (siteUrl.trim().length < 3 || competitorUrl.trim().length < 3) {
      setError('Informe o endereço do seu site e o de um concorrente.')
      return
    }
    setError(null)
    setStep(2)
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (sending) return
    const fd = new FormData(e.currentTarget)
    captureUtm()
    const payload = {
      name: String(fd.get('name') ?? ''),
      company: String(fd.get('company') ?? ''),
      email: String(fd.get('email') ?? ''),
      whatsapp: unmaskDigits(whatsapp),
      siteUrl,
      competitorUrl,
      lgpd: fd.get('lgpd') === 'on',
      website: String(fd.get('website') ?? ''),
      utm: readUtm(),
    }
    if (payload.whatsapp && (payload.whatsapp.length < 10 || payload.whatsapp.length > 11)) {
      setError('O WhatsApp é opcional. Se preencher, informe com DDD.')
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

  const shell = 'rounded-2xl border border-mute/25 bg-ink-card p-5 shadow-[0_0_60px_rgba(99,56,223,0.25)] sm:p-6'

  if (status === 'done') {
    return (
      <div id="teste" className={`${shell} scroll-mt-24 text-center`}>
        <h2 className="mb-2 text-2xl text-paper-pure">Relatório sendo gerado</h2>
        <p className="mb-5 text-sm text-paper/80">Chega no seu e-mail em instantes. Confira também a caixa de spam.</p>
        <div className="flex flex-col gap-3">
          {premium && (
            <a className="btn-secondary min-h-[44px] border-brand-vivid" href="/aeo-geo/premium">
              Quer ver o que as IAs realmente respondem? Conheça o relatório completo
            </a>
          )}
          <a className="text-sm underline" href="/exemplo">Ver um relatório de exemplo</a>
        </div>
      </div>
    )
  }

  return (
    <div id="teste" className={`${shell} scroll-mt-24`}>
      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="font-semibold text-paper-pure">{step === 1 ? 'Seu site e um concorrente' : 'Para onde enviamos o relatório'}</span>
          <span className="text-paper/70">{step} de 2</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-ink-line" role="progressbar" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step}>
          <div className={`h-full rounded-full bg-brand-vivid transition-all ${step === 1 ? 'w-1/2' : 'w-full'}`} />
        </div>
      </div>

      {step === 1 ? (
        <form onSubmit={goStep2} className="flex flex-col gap-4" noValidate>
          <div>
            <label className="field-label" htmlFor="siteUrl">URL do seu site</label>
            <input id="siteUrl" name="siteUrl" type="text" inputMode="url" autoComplete="url" className="field-input" placeholder="seusite.com.br" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="competitorUrl">URL de um concorrente</label>
            <input id="competitorUrl" name="competitorUrl" type="text" inputMode="url" className="field-input" placeholder="concorrente.com.br" value={competitorUrl} onChange={(e) => setCompetitorUrl(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-brand-vivid">{error}</p>}
          <button type="submit" className="btn-primary min-h-[48px] text-base">Ver minha visibilidade</button>
          <p className="text-sm text-paper/70">Grátis, sem cartão. Leva 1 minuto e o resultado chega por e-mail.</p>
        </form>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <button type="button" className="self-start py-2 text-sm underline" onClick={() => { setStep(1); setError(null); setStatus('idle') }} disabled={sending}>Voltar</button>
          <Field id="name" label="Seu nome" autoComplete="name" disabled={sending} autoFocus />
          <Field id="company" label="Sua empresa" autoComplete="organization" disabled={sending} />
          <Field id="email" label="Seu e-mail" type="email" autoComplete="email" disabled={sending} />
          <div>
            <label className="field-label" htmlFor="whatsapp">Seu WhatsApp (opcional)</label>
            <input id="whatsapp" name="whatsapp" type="tel" inputMode="numeric" className="field-input" placeholder="(00) 00000-0000" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))} disabled={sending} />
          </div>

          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="website">Website</label>
            <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <label className="flex items-start gap-3 text-sm text-paper/90">
            <input type="checkbox" name="lgpd" className="mt-1 h-4 w-4 accent-brand" disabled={sending} />
            <span>{lgpdText('este relatório')}</span>
          </label>

          {error && <p role="alert" className="text-sm text-brand-vivid">{error}</p>}

          <button type="submit" className="btn-primary min-h-[48px] text-base" disabled={sending}>
            {sending ? 'Analisando os dois sites, isso leva alguns segundos...' : 'Gerar meu relatório'}
          </button>
        </form>
      )}
    </div>
  )
}

function Field({ id, label, type = 'text', ...rest }: { id: string; label: string; type?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} name={id} type={type} required className="field-input" {...rest} />
    </div>
  )
}
