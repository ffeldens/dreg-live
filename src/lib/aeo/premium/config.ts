import 'server-only'

export const REPORT_CC = 'felipe@feldens.com'

export function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://diagnostico.mudacao.com.br').replace(/\/$/, '')
}

export function reportUrl(token: string): string {
  return `${siteBase()}/aeo-geo/r/${token}`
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
export const premiumPriceCents = () => num(process.env.AEO_PREMIUM_PRICE_CENTS, 4700)
