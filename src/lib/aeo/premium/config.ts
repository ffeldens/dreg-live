import 'server-only'

export const REPORT_CC = 'felipe@feldens.com'

export function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://diagnostico.mudacao.com.br').replace(/\/$/, '')
}

export function reportUrl(token: string): string {
  return `${siteBase()}/aeo-geo/r/${token}`
}

export function reportPdfUrl(token: string): string {
  return `${reportUrl(token)}/pdf`
}

export const num = (v: string | undefined, d: number): number => {
  const n = Number(v)
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : d
}

/** Flag 0/1 por env, com default. */
export const flag = (name: string, d: boolean): boolean => {
  const v = process.env[name]
  if (v === undefined || v === '') return d
  return v === '1' || v.toLowerCase() === 'true'
}

/** Chave geral do premium: sem AEO_PREMIUM_ENABLED=1 os CTAs somem e a pagina mostra "em breve". */
export const premiumEnabled = () => flag('AEO_PREMIUM_ENABLED', false)

export const costCapUsd = () => num(process.env.AEO_COST_CAP_USD, 6)
export const usdBrl = () => num(process.env.AEO_USD_BRL, 5)
export const adminToken = () => process.env.AEO_ADMIN_TOKEN || ''

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY
export const premiumPriceCents = () => num(process.env.AEO_PREMIUM_PRICE_CENTS, 9900)

// Codigo promocional (valor so em env; nunca aparece em pagina publica).
const promoCode = () => (process.env.AEO_PROMO_CODE || '').trim()
export const promoPriceCents = () => num(process.env.AEO_PROMO_PRICE_CENTS, 4700)

/** Preco a cobrar para o codigo informado (case-insensitive, com trim). Invalido/vazio = preco cheio. */
export function priceFor(code?: string | null): { cents: number; full: number; promoApplied: boolean } {
  const full = premiumPriceCents()
  const expected = promoCode().toLowerCase()
  const given = (code ?? '').trim().toLowerCase()
  if (expected && given && given === expected) return { cents: Math.min(promoPriceCents(), full), full, promoApplied: true }
  return { cents: full, full, promoApplied: false }
}

/** 9900 -> "R$ 99"; 9950 -> "R$ 99,50". Unica fonte dos textos de preco. */
export function formatBRL(cents: number): string {
  const v = cents / 100
  return `R$ ${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')}`
}
