import 'server-only'
import { getBrand } from '../brand'

export const REPORT_CC = getBrand().reportCc

export function siteBase(): string {
  return ((process.env.NEXT_PUBLIC_SITE_URL || '').trim() || getBrand().defaultBase).replace(/\/$/, '')
}

export function reportUrl(token: string): string {
  return `${siteBase()}/aeo-geo/r/${token}`
}

/** Expiracao opcional do link do relatorio: AEO_REPORT_TTL_DAYS (padrao: nunca expira). */
export function reportExpired(job: { finished_at: string | null; created_at: string }): boolean {
  const days = num(process.env.AEO_REPORT_TTL_DAYS, 0)
  if (days <= 0) return false
  const base = new Date(job.finished_at ?? job.created_at).getTime()
  return Date.now() - base > days * 86_400_000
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

/**
 * Desliga os dois crons deste projeto (AEO_CRON_DISABLED=1). Dois projetos Vercel (dreg-live e veja-ia) compartilham o
 * Supabase: se os dois rodassem o cron, cada um poderia pegar jobs do outro e mandar e-mail com a marca errada.
 * Desde a F5 (coluna brand, migracao 0010) a fila e o cron filtram pela marca da instancia, entao depois de rodar o
 * SQL 0010 os dois projetos podem rodar cron. Antes da 0010, manter desligado no veja-ia.
 */
export const cronDisabled = () => flag('AEO_CRON_DISABLED', false)

/** Chave geral do premium: sem AEO_PREMIUM_ENABLED=1 os CTAs somem e a pagina mostra "em breve". */
export const premiumEnabled = () => flag('AEO_PREMIUM_ENABLED', false)

export const costCapUsd = () => num(process.env.AEO_COST_CAP_USD, 6)
export const usdBrl = () => num(process.env.AEO_USD_BRL, 5)
export const adminToken = () => (process.env.AEO_ADMIN_TOKEN || '').trim()

export const stripeConfigured = () => !!(process.env.STRIPE_SECRET_KEY || '').trim()
export const premiumPriceCents = () => num(process.env.AEO_PREMIUM_PRICE_CENTS, 9900)

// Codigos promocionais (valores so em env; nunca em pagina publica).
// AEO_PROMO_CODES="SALESCLUBE:4700,MUDACAO27:0" (codigo:centavos). Compat: AEO_PROMO_CODE + AEO_PROMO_PRICE_CENTS.
export const promoPriceCents = () => num(process.env.AEO_PROMO_PRICE_CENTS, 4700)

/** "A:4700, b:0" -> Map(A -> 4700, B -> 0), chaves em caixa alta. Itens invalidos sao ignorados. */
export function parsePromoCodes(raw: string | undefined): Map<string, number> {
  const m = new Map<string, number>()
  for (const part of (raw ?? '').split(',')) {
    const [code, cents] = part.split(':').map((x) => x.trim())
    const n = Number(cents)
    if (code && cents !== undefined && cents !== '' && Number.isInteger(n) && n >= 0) m.set(code.toUpperCase(), n)
  }
  return m
}

function promoTable(): Map<string, number> {
  const t = parsePromoCodes(process.env.AEO_PROMO_CODES)
  const legacy = (process.env.AEO_PROMO_CODE || '').trim().toUpperCase()
  if (legacy && !t.has(legacy)) t.set(legacy, promoPriceCents())
  return t
}

/** Preco a cobrar para o codigo informado (case-insensitive, com trim). Invalido/vazio = preco cheio. */
export function priceFor(code?: string | null): { cents: number; full: number; promoApplied: boolean; code: string | null } {
  const full = premiumPriceCents()
  const key = (code ?? '').trim().toUpperCase()
  const cents = key ? promoTable().get(key) : undefined
  if (cents !== undefined) return { cents: Math.min(cents, full), full, promoApplied: true, code: key }
  return { cents: full, full, promoApplied: false, code: null }
}

/** 9900 -> "R$ 99"; 9950 -> "R$ 99,50". Unica fonte dos textos de preco. */
export function formatBRL(cents: number): string {
  const v = cents / 100
  return `R$ ${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')}`
}
