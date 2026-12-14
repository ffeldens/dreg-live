'use client'

import { useState } from 'react'
import { maskWhatsapp, unmaskDigits } from '@/lib/whatsapp'
import { trackMeta } from '@/lib/aeo/meta-pixel'

type Status = 'idle' | 'sending' | 'redirecting' | 'queued' | 'error'

interface FormProps {
  price: string
  /** Rota que recebe o pedido (padrao: relatorio avulso). */
  endpoint?: string
  /** Campo de codigo promocional (so o avulso tem). */
  promo?: boolean
  /** Sufixo do preco no botao, ex.: "/mês". */
  priceSuffix?: string
  lgpdText?: string
  /** Texto do botao; substitui o padrao "Continuar para o pagamento". */
  cta?: string
}

export function PremiumForm({ price, endpoint = '/api/aeo-premium/order', promo: showPromo = true, priceSuffix = '', cta, lgpdText = 'Autorizo o Sales Club a entrar em contato comigo sobre este relatório, conforme a LGPD.' }: FormProps) {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [whatsapp, setWhatsapp] = useState('')
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
  const [promo, setPromo] = useState('')
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [promoPrice, setPromoPrice] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  async function applyPromo() {
    if (!promo.trim() || checking) return
    setChecking(true)
    try {
      const res = await fetch('/api/aeo-premium/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promo }),
      })
      const d = (await res.json().catch(() => ({}))) as { valid?: boolean; free?: boolean; price?: string; error?: string }
      if (!res.ok) setPromoMsg({ ok: false, text: d.error ?? 'Não foi possível validar o código agora.' })
      else if (d.valid) {
        setPromoPrice(d.free ? 'grátis' : (d.price ?? null))
        setPromoMsg({ ok: true, text: d.free ? 'Código aplicado: seu relatório é gratuito.' : `Código aplicado: ${d.price} em vez de ${price}.` })
      } else {
        setPromoPrice(null)
        setPromoMsg({ ok: false, text: `Código inválido. Você pode continuar pelo valor de ${price}.` })
      }
    } catch {
      setPromoMsg({ ok: false, text: 'Sem conexão. Tente novamente.' })
    } finally {
      setChecking(false)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (status === 'sending') return
    const fd = new FormData(e.currentTarget)
    const competitors = [1, 2, 3].map((i) => String(fd.get(`competitor${i}`) ?? '').trim()).filter(Boolean)
    const payload = {
      name: String(fd.get('name') ?? ''),
      company: String(fd.get('company') ?? ''),
      email: String(fd.get('email') ?? ''),
      whatsapp: unmaskDigits(whatsapp),
      siteUrl: String(fd.get('siteUrl') ?? ''),
      competitors,
      pitch: String(fd.get('pitch') ?? ''),
      promoCode: showPromo ? promo.trim() || undefined : undefined,
      lgpd: fd.get('lgpd') === 'on',
      website: String(fd.get('website') ?? ''),
    }
    if (payload.whatsapp.length < 10 || payload.whatsapp.length > 11) {
      setError('Informe um WhatsApp válido com DDD.')
      setStatus('error')
      return
    }
    if (!competitors.length) {
      setError('Informe pelo menos 1 concorrente.')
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
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; checkoutUrl?: string | null; redirectUrl?: string }
      if (!res.ok) {
        setError(data.error ?? 'Algo deu errado. Tente novamente.')
        setStatus('error')
        return
      }
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl
        return
      }
      if (data.checkoutUrl) {
        trackMeta('InitiateCheckout')
        setCheckoutUrl(data.checkoutUrl)
        setStatus('redirecting')
        window.location.href = data.checkoutUrl
        return
      }
      setStatus('queued')
    } catch {
      setError('Sem conexão. Tente novamente.')
      setStatus('error')
    }
  }

  if (status === 'redirecting') {
    return (
      <div className="py-8 text-center">
        <h2 className="mb-2 text-xl font-bold text-paper">Levando você ao pagamento seguro</h2>
        <p className="mb-4 text-sm text-mute">Se nada acontecer em alguns segundos, use o botão abaixo.</p>
        {checkoutUrl && (
          <a className="btn-primary" href={checkoutUrl}>
            Ir para o pagamento
          </a>
        )}
      </div>
    )
  }
  if (status === 'queued') {
    return (
      <div className="py-8 text-center">
        <h2 className="mb-2 text-xl font-bold text-paper">Pedido recebido</h2>
        <p className="text-sm text-mute">
          Enviaremos o link de pagamento para o seu e-mail em breve. Assim que o pagamento for confirmado, o relatório é gerado e chega
          automaticamente. Confira também a caixa de spam.
        </p>
      </div>
    )
  }

  const sending = status === 'sending'
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <F id="name" label="Seu nome" autoComplete="name" disabled={sending} />
      <F id="company" label="Sua empresa" autoComplete="organization" disabled={sending} />
      <F id="email" label="Seu e-mail" type="email" autoComplete="email" disabled={sending} />
      <div>
        <label className="field-label" htmlFor="whatsapp">Seu WhatsApp</label>
        <input
          id="whatsapp" name="whatsapp" type="tel" inputMode="numeric" required className="field-input"
          placeholder="(00) 00000-0000" autoComplete="tel" value={whatsapp}
          onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))} disabled={sending}
        />
      </div>
      <F id="siteUrl" label="URL do seu site" placeholder="seusite.com.br" inputMode="url" disabled={sending} />
      <F id="competitor1" label="Concorrente 1" placeholder="concorrente.com.br" inputMode="url" disabled={sending} />
      <F id="competitor2" label="Concorrente 2 (opcional)" required={false} placeholder="concorrente2.com.br" inputMode="url" disabled={sending} />
      <F id="competitor3" label="Concorrente 3 (opcional)" required={false} placeholder="concorrente3.com.br" inputMode="url" disabled={sending} />
      <div>
        <label className="field-label" htmlFor="pitch">O que sua empresa vende e para quem (opcional)</label>
        <textarea
          id="pitch" name="pitch" rows={2} maxLength={400} className="field-input" disabled={sending}
          placeholder="Ex.: consultoria de gestão comercial para indústrias B2B de médio porte"
        />
        <p className="mt-1 text-xs text-mute">Em 1 frase. Ajuda a gerar perguntas mais fiéis ao seu mercado.</p>
      </div>

      {showPromo && <div>
        <label className="field-label" htmlFor="promoCode">Código promocional (opcional)</label>
        <div className="flex gap-2">
          <input
            id="promoCode" name="promoCode" type="text" className="field-input" autoComplete="off" autoCapitalize="characters"
            value={promo} disabled={sending}
            onChange={(e) => { setPromo(e.target.value); setPromoMsg(null); setPromoPrice(null) }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyPromo() } }}
          />
          <button type="button" className="btn-secondary shrink-0" onClick={applyPromo} disabled={sending || checking || !promo.trim()}>
            {checking ? '...' : 'Aplicar'}
          </button>
        </div>
        {promoMsg && <p role="status" className={`mt-1 text-xs ${promoMsg.ok ? 'text-teal' : 'text-brand-vivid'}`}>{promoMsg.text}</p>}
      </div>}

      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-sm text-paper/90">
        <input type="checkbox" name="lgpd" className="mt-1 h-4 w-4 accent-[#AF0002]" disabled={sending} />
        <span>{lgpdText}</span>
      </label>

      <p className="text-xs text-mute">
        Para gerar o relatório, o endereço dos sites e a descrição que você informar são enviados a provedores de IA sediados nos EUA (OpenAI, Anthropic, Google e Perplexity). Não enviamos o seu e-mail, nome nem WhatsApp a eles.
      </p>

      {error && <p role="alert" className="text-sm text-brand-vivid">{error}</p>}

      <button type="submit" className="btn-primary" disabled={sending}>
        {sending ? 'Preparando o pagamento...' : promoPrice === 'grátis' ? 'Gerar meu relatório grátis' : cta ? cta : `Continuar para o pagamento (${promoPrice ?? price}${priceSuffix})`}
      </button>
    </form>
  )
}

function F({
  id, label, type = 'text', required = true, ...rest
}: { id: string; label: string; type?: string; required?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} name={id} type={type} required={required} className="field-input" {...rest} />
    </div>
  )
}
