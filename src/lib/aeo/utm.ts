// Atribuicao por canal (UTM) da LP /aeo-geo. Funcoes puras, usadas no client e na API.

export interface Utm {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

/** Canais com origem propria no endpoint de leads do site oficial (whitelist la: LEAD_SOURCES). */
export const KNOWN_CHANNELS = ['linkedin', 'instagram', 'blog'] as const

/** lowercase, so [a-z0-9-], maximo 24 chars; vazio vira ''. */
export function sanitizeUtmSource(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, 24)
    .replace(/-+$/, '')
}

/** Campos medium/campaign: mesmo alfabeto, 40 chars (so metadado, nao vira origem). */
function sanitizeUtmField(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '')
}

/** Normaliza um objeto utm vindo do client (nao confiavel). Chaves vazias somem. */
export function sanitizeUtm(raw: unknown): Utm {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: Utm = {}
  const s = sanitizeUtmSource(o.utm_source)
  const m = sanitizeUtmField(o.utm_medium)
  const c = sanitizeUtmField(o.utm_campaign)
  if (s) out.utm_source = s
  if (m) out.utm_medium = m
  if (c) out.utm_campaign = c
  return out
}

/**
 * Origem do lead no site oficial: "aeo-geo-<canal>" quando o utm_source sanitizado e um canal
 * conhecido; qualquer outra coisa cai em "aeo-geo" (o utm segue nos campos utm_* do lead).
 */
export function leadSourceFor(utm: Utm | undefined | null): string {
  const s = sanitizeUtmSource(utm?.utm_source)
  return (KNOWN_CHANNELS as readonly string[]).includes(s) ? `aeo-geo-${s}` : 'aeo-geo'
}
