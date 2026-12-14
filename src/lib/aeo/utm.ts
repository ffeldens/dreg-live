// Atribuicao por canal (UTM) da LP /aeo-geo. Funcoes puras, usadas no client e na API.

export interface Utm {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  /** Hostname de document.referrer (so o dominio, max 64). Metadado; nao vira origem sozinho. */
  referrer?: string
  /** true quando utm_source foi inferido do referrer (nunca vem do client). */
  utm_inferred?: boolean
}

/** Canais com origem propria no endpoint de leads do site oficial (whitelist la: LEAD_SOURCES). */
export const KNOWN_CHANNELS = ['linkedin', 'instagram', 'blog', 'whatsapp', 'email', 'facebook', 'x', 'google-organico'] as const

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

/** Referrer vira so o hostname (sem www), [a-z0-9.-], max 64. Aceita URL completa ou hostname; lixo vira ''. */
export function sanitizeReferrer(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const t = raw.trim().slice(0, 512)
  if (!t) return ''
  let host = ''
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`).hostname
  } catch {
    return ''
  }
  return host.toLowerCase().replace(/^www\./, '').replace(/[^a-z0-9.-]+/g, '').replace(/^[.-]+/, '').slice(0, 64).replace(/[.-]+$/, '')
}

const REFERRER_CHANNELS: Array<[RegExp, string]> = [
  [/^(?:[a-z0-9-]+\.)*(?:linkedin\.com|lnkd\.in)$/, 'linkedin'],
  [/^(?:[a-z0-9-]+\.)*instagram\.com$/, 'instagram'],
  [/^(?:[a-z0-9-]+\.)*(?:facebook\.com|fb\.com)$/, 'facebook'],
  [/^(?:[a-z0-9-]+\.)*(?:t\.co|x\.com|twitter\.com)$/, 'x'],
  [/^(?:[a-z0-9-]+\.)*(?:wa\.me|whatsapp\.com)$/, 'whatsapp'],
  [/^(?:[a-z0-9-]+\.)*google\.[a-z]{2,3}(?:\.[a-z]{2})?$/, 'google-organico'],
]

/** Canal inferido de um referrer conhecido ('' se nao reconhecer). */
export function channelFromReferrer(referrer: unknown): string {
  const host = sanitizeReferrer(referrer)
  if (!host) return ''
  return REFERRER_CHANNELS.find(([re]) => re.test(host))?.[1] ?? ''
}

/**
 * Sem utm_source e com referrer conhecido: preenche utm_source com o canal e marca utm_inferred.
 * Com utm_source (qualquer valor) nao mexe: a UTM explicita sempre ganha.
 */
export function applyReferrerFallback(utm: Utm): Utm {
  if (utm.utm_source) return utm
  const ch = channelFromReferrer(utm.referrer)
  return ch ? { ...utm, utm_source: ch, utm_inferred: true } : utm
}

/** Normaliza um objeto utm vindo do client (nao confiavel). Chaves vazias somem. utm_inferred nunca e aceito daqui. */
export function sanitizeUtm(raw: unknown): Utm {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: Utm = {}
  const s = sanitizeUtmSource(o.utm_source)
  const m = sanitizeUtmField(o.utm_medium)
  const c = sanitizeUtmField(o.utm_campaign)
  if (s) out.utm_source = s
  if (m) out.utm_medium = m
  if (c) out.utm_campaign = c
  const r = sanitizeReferrer(o.referrer)
  if (r) out.referrer = r
  return out
}

/**
 * Origem do lead no site oficial: "<prefixo>-<canal>" quando o utm_source sanitizado e um canal
 * conhecido; qualquer outra coisa cai em "<prefixo>" (o utm segue nos campos utm_* do lead).
 * Prefixo padrao "aeo-geo" (Sales Club); a Veja-IA usa "veja-ia" (brand.leads.sourcePrefix).
 */
export function leadSourceFor(utm: Utm | undefined | null, prefix = 'aeo-geo'): string {
  const s = sanitizeUtmSource(utm?.utm_source)
  return (KNOWN_CHANNELS as readonly string[]).includes(s) ? `${prefix}-${s}` : prefix
}
