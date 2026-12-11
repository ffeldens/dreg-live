import type { BrandInfo, BrandKey, Mention } from './types'

/** minusculas, sem acento, espacos colapsados. */
export const norm = (s: string): string =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

export function hostOf(urlOrHost: string): string {
  try {
    return new URL(urlOrHost.includes('://') ? urlOrHost : `https://${urlOrHost}`).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return urlOrHost.toLowerCase().replace(/^www\./, '')
  }
}

/** "sales-club.com.br" -> ["sales club", "salesclub", "sales-club"] */
export function aliasesFromHost(host: string): string[] {
  const parts = host.replace(/^www\./, '').split('.')
  const second = new Set(['com', 'net', 'org', 'gov', 'edu', 'co'])
  let label = parts[0]!
  if (parts.length >= 3 && second.has(parts[parts.length - 2]!)) label = parts[parts.length - 3]!
  else if (parts.length >= 2) label = parts[parts.length - 2]!
  return [...new Set([label.replace(/-/g, ' '), label.replace(/-/g, ''), label])]
}

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Aliases curtos demais geram falso positivo; exigem 4+ caracteres (3 se tiver espaco). */
export function usableAlias(a: string): boolean {
  const n = norm(a)
  return n.length >= 4 || (n.length >= 3 && n.includes(' '))
}

/** Termos genericos: sozinhos nao identificam uma marca (inflariam o share of voice do concorrente). */
export const GENERIC = new Set([
  'vendas', 'venda', 'home', 'inicio', 'consultoria', 'empresa', 'empresas', 'site', 'pagina', 'blog', 'servicos', 'solucoes',
  'tecnologia', 'marketing', 'gestao', 'comercial', 'brasil', 'negocios', 'grupo', 'online', 'digital', 'sistema', 'sistemas',
  'software', 'portal', 'loja', 'contato', 'sobre', 'clientes', 'produtos', 'agencia', 'plataforma', 'treinamento', 'cursos',
])

/** Alias extra so vale se tiver relacao com o nome declarado ou com o dominio. */
function relatedAlias(alias: string, anchors: string[]): boolean {
  const a = norm(alias)
  if (GENERIC.has(a)) return false
  const aTokens = a.split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC.has(t))
  return anchors.some((anc) => {
    const n = norm(anc)
    if (!n) return false
    if (a.includes(n) || n.includes(a.replace(/\s+/g, ''))) return true
    const nTokens = n.split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC.has(t))
    return aTokens.some((t) => nTokens.includes(t))
  })
}

/**
 * `trusted` = aliases vindos do proprio site do cliente (nome extraido, og:site_name): nao exigem relacao
 * com o nome digitado no form (que pode ser razao social ou texto livre) e aceitam 3 caracteres (ex.: "C&A").
 * Termos genericos continuam descartados.
 */
export function buildBrand(key: BrandKey, label: string, host: string, extra: string[] = [], trusted: string[] = []): BrandInfo {
  const hostAliases = aliasesFromHost(host)
  const anchors = [label, ...hostAliases]
  const related = extra.filter((e) => relatedAlias(e, anchors))
  const own = trusted.filter((t) => t && !GENERIC.has(norm(t)) && norm(t).length >= 3)
  const aliases = [...new Set([label, ...related, ...own, ...hostAliases].map(norm).filter((a) => usableAlias(a) || own.some((o) => norm(o) === a)))]
  return { key, label, host: hostOf(host), aliases }
}

/** Menção por nome (texto) ou dominio no texto; "cited" = dominio nas citacoes. */
export function detectMentions(text: string, citations: string[], brands: BrandInfo[]): Record<string, Mention> {
  const t = norm(text)
  const citeHosts = citations.map(hostOf)
  const out: Record<string, Mention> = {}
  for (const b of brands) {
    const byName = b.aliases.some((a) => new RegExp(`(?<![\\p{L}\\p{N}])${escRe(a)}(?![\\p{L}\\p{N}])`, 'u').test(t))
    const byHostInText = t.includes(b.host)
    const cited = citeHosts.some((h) => h === b.host || h.endsWith(`.${b.host}`))
    out[b.key] = { mentioned: byName || byHostInText || cited, cited }
  }
  return out
}

/** Trecho em torno da primeira ocorrencia de uma marca (para destaques). */
export function excerptAround(text: string, brand: BrandInfo, max = 280): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const n = norm(flat)
  let idx = -1
  for (const a of [...brand.aliases, brand.host]) {
    idx = n.indexOf(a)
    if (idx >= 0) break
  }
  if (idx < 0) return flat.slice(0, max)
  const start = Math.max(0, idx - Math.floor(max / 3))
  const slice = flat.slice(start, start + max)
  return (start > 0 ? '…' : '') + slice + (start + max < flat.length ? '…' : '')
}
