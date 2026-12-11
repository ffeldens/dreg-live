import 'server-only'
import { safeFetch, type FetchResult } from './safe-fetch'

/**
 * Robos de BUSCA/VISIBILIDADE: sao os que decidem se o site pode aparecer nas
 * respostas das IAs (busca do ChatGPT, Claude, Perplexity, Google, Apple, Bing).
 * Entram na nota. Fonte: documentacao oficial de cada fornecedor (ex.:
 * developers.openai.com/api/docs/bots).
 */
export const SEARCH_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'Googlebot',
  'Applebot',
  'Bingbot',
] as const

/**
 * Robos de TREINAMENTO: coletam conteudo para treinar modelos. Sao controles
 * independentes da busca: bloqueá-los e uma escolha legitima de protecao de
 * conteudo e NAO afeta a nota nem a presenca nas respostas.
 */
export const TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
] as const

export const AI_CRAWLERS = [...SEARCH_BOTS, ...TRAINING_BOTS] as const
export type CrawlerName = (typeof AI_CRAWLERS)[number]
export type CrawlerStatus = 'allowed' | 'blocked'

/** Tri-estado: true/false = medido; null = nao foi possivel avaliar. */
export type Tri = boolean | null

export interface HomeInfo {
  title: string | null
  titleLength: number
  metaDescription: string | null
  metaDescriptionLength: number
  canonical: string | null
  noindex: boolean
  h1Count: number
  jsonLdTypes: string[]
  hasSameAs: boolean
  sameAsCount: number
  wordCount: number
  hasFaqSection: boolean
  /** og:site_name da home (nome comercial declarado pelo proprio site) */
  siteName?: string | null
}

export interface SiteAnalysis {
  input: string
  host: string
  reachable: boolean
  https: Tri
  wwwCoherent: Tri
  robots: { found: Tri; crawlers: Record<CrawlerName, CrawlerStatus> | null }
  llmsTxt: Tri
  llmsFullTxt: Tri
  sitemap: Tri
  home: HomeInfo | null
}

// ---------------------------------------------------------------- robots

interface Rule { allow: boolean; path: string }
interface Group { agents: string[]; rules: Rule[] }

function parseRobots(text: string): Group[] {
  const groups: Group[] = []
  let current: Group | null = null
  let lastWasAgent = false
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim()
    if (!line) continue
    const idx = line.indexOf(':')
    if (idx < 0) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
    } else if (key === 'allow' || key === 'disallow') {
      lastWasAgent = false
      if (current) current.rules.push({ allow: key === 'allow', path: value })
    } else {
      lastWasAgent = false
    }
  }
  return groups
}

function ruleMatchesRoot(path: string): number {
  // Retorna o comprimento do match contra "/" (-1 se nao casa).
  if (path === '') return -1
  const p = path.replace(/\$$/, '')
  if (p === '/' || p === '/*' || p === '*') return p.length
  return -1
}

function crawlerStatus(groups: Group[], bot: string): CrawlerStatus {
  const name = bot.toLowerCase()
  let group = groups.find((g) => g.agents.includes(name))
  if (!group) group = groups.find((g) => g.agents.includes('*'))
  if (!group) return 'allowed'
  let best = -1
  let allowed = true
  for (const r of group.rules) {
    const len = ruleMatchesRoot(r.path)
    if (len < 0) continue
    // Mais especifico vence; empate favorece Allow.
    if (len > best || (len === best && r.allow)) {
      best = len
      allowed = r.allow
    }
  }
  return allowed ? 'allowed' : 'blocked'
}

// ------------------------------------------------------------------ html

const looksLikeHtml = (s: string) => /^\s*(<!doctype html|<html|<head|<body)/i.test(s)

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
}

function collectTypes(node: unknown, types: Set<string>, state: { sameAs: number }): void {
  if (Array.isArray(node)) {
    node.forEach((n) => collectTypes(n, types, state))
    return
  }
  if (!node || typeof node !== 'object') return
  const obj = node as Record<string, unknown>
  const t = obj['@type']
  if (typeof t === 'string') types.add(t)
  else if (Array.isArray(t)) t.forEach((x) => typeof x === 'string' && types.add(x))
  const sa = obj['sameAs']
  if (Array.isArray(sa)) state.sameAs += sa.filter((x) => typeof x === 'string').length
  else if (typeof sa === 'string' && sa) state.sameAs += 1
  for (const v of Object.values(obj)) if (v && typeof v === 'object') collectTypes(v, types, state)
}

export function parseHome(html: string): HomeInfo {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = titleMatch ? decodeEntities(titleMatch[1]!.replace(/\s+/g, ' ').trim()) : null

  let metaDescription: string | null = null
  let siteName: string | null = null
  let noindex = false
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const name = (attr(tag, 'name') ?? '').toLowerCase()
    const content = attr(tag, 'content')
    if (name === 'description' && content !== null && metaDescription === null) {
      metaDescription = decodeEntities(content.trim())
    }
    if (siteName === null && (attr(tag, 'property') ?? '').toLowerCase() === 'og:site_name' && content?.trim()) {
      siteName = decodeEntities(content.trim()).slice(0, 80)
    }
    if ((name === 'robots' || name === 'googlebot') && content && /noindex/i.test(content)) noindex = true
  }

  let canonical: string | null = null
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if ((attr(tag, 'rel') ?? '').toLowerCase().split(/\s+/).includes('canonical')) {
      canonical = attr(tag, 'href')
      break
    }
  }

  const types = new Set<string>()
  const state = { sameAs: 0 }
  const ldRe = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi
  for (const m of html.matchAll(ldRe)) {
    try {
      collectTypes(JSON.parse(m[1]!.trim()), types, state)
    } catch {
      /* JSON-LD invalido: ignora */
    }
  }

  const h1Count = (html.match(/<h1\b/gi) ?? []).length

  const visible = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
  const wordCount = (visible.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) ?? []).length

  const hasFaqSection =
    types.has('FAQPage') ||
    /<h[1-6][^>]*>[^<]*(faq|perguntas frequentes|d[uú]vidas frequentes|perguntas e respostas)/i.test(html) ||
    /\b(id|class)\s*=\s*["'][^"']*\bfaq\b/i.test(html) ||
    (html.match(/<details\b/gi) ?? []).length >= 3

  return {
    title,
    titleLength: title?.length ?? 0,
    metaDescription,
    metaDescriptionLength: metaDescription?.length ?? 0,
    canonical,
    noindex,
    h1Count,
    jsonLdTypes: [...types],
    hasSameAs: state.sameAs > 0,
    sameAsCount: state.sameAs,
    wordCount,
    hasFaqSection,
    siteName,
  }
}

// -------------------------------------------------------------- analysis

/**
 * 404/410 (e demais 4xx) = o servidor respondeu que NAO existe: false.
 * Falha de rede/timeout, 429 e 5xx = a checagem em si falhou: null (n/d).
 */
function existsAsText(r: FetchResult, minLen: number): Tri {
  if (!r.ok) return null
  if (r.status === 429 || r.status >= 500) return null
  if (r.status < 200 || r.status >= 300) return false
  if (/text\/html/i.test(r.contentType) || looksLikeHtml(r.body)) return false
  return r.body.trim().length >= minLen
}

const FILE_TIMEOUT_MS = 6000

/** Busca um arquivo auxiliar (robots, llms, sitemap) e tenta de novo UMA vez se a rede falhar:
 * sob carga (varias requisicoes em paralelo, hop extra raiz->www) um timeout isolado
 * virava "n/d" e derrubava a nota de um site saudavel. Resposta HTTP (inclusive 404) nao repete. */
async function fetchFile(url: string, maxBytes: number): Promise<FetchResult> {
  const r = await safeFetch(url, { timeoutMs: FILE_TIMEOUT_MS, maxBytes })
  if (r.ok) return r
  return safeFetch(url, { timeoutMs: FILE_TIMEOUT_MS, maxBytes })
}

const isSitemapXml = (r: FetchResult) =>
  r.ok && r.status >= 200 && r.status < 300 && /<(urlset|sitemapindex)\b/i.test(r.body)

export async function analyzeSite(origin: URL): Promise<SiteAnalysis> {
  const host = origin.hostname
  const base = `https://${host}`
  const altHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`

  // Fase 1: home e sondas de redirecionamento (definem a origem canonica).
  const [home, httpProbe, altProbe] = await Promise.all([
    safeFetch(`${base}/`, { timeoutMs: 5000 }),
    safeFetch(`http://${host}/`, { timeoutMs: 4000, maxBytes: 1000, maxRedirects: 0 }),
    safeFetch(`https://${altHost}/`, { timeoutMs: 4000, maxBytes: 1000, maxRedirects: 0 }),
  ])

  const reachable = home.ok && home.status >= 200 && home.status < 400

  // Arquivos auxiliares vivem na origem em que a home de fato responde (apos o redirect raiz<->www):
  // alguns servidores so publicam sitemap/robots/llms no host canonico.
  let canon = base
  let canonHost = host
  if (home.ok) {
    try {
      const u = new URL(home.finalUrl)
      canon = u.origin
      canonHost = u.hostname
    } catch { /* mantem base */ }
  }

  // Fase 2: arquivos.
  const [robots, llms, llmsFull, sitemap, sitemapIndex] = await Promise.all([
    fetchFile(`${canon}/robots.txt`, 300_000),
    fetchFile(`${canon}/llms.txt`, 200_000),
    fetchFile(`${canon}/llms-full.txt`, 50_000),
    fetchFile(`${canon}/sitemap.xml`, 200_000),
    fetchFile(`${canon}/sitemap_index.xml`, 200_000),
  ])

  // robots.txt
  let robotsFound: Tri = null
  let crawlers: Record<CrawlerName, CrawlerStatus> | null = null
  if (robots.ok) {
    const isRobots =
      robots.status >= 200 && robots.status < 300 &&
      !looksLikeHtml(robots.body) && /user-agent|disallow|sitemap/i.test(robots.body)
    robotsFound = isRobots
    const groups = isRobots ? parseRobots(robots.body) : []
    crawlers = Object.fromEntries(
      AI_CRAWLERS.map((c) => [c, crawlerStatus(groups, c)]),
    ) as Record<CrawlerName, CrawlerStatus>
  }

  // sitemap: /sitemap.xml (com redirects), /sitemap_index.xml ou diretiva Sitemap do robots (verificada)
  const sitemapTries: FetchResult[] = [sitemap, sitemapIndex]
  let sitemapOk: Tri = sitemapTries.some(isSitemapXml) ? true : null
  const declared = robots.ok && robots.status >= 200 && robots.status < 300 && !looksLikeHtml(robots.body)
    ? [...robots.body.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]!).filter((u) => /^https?:\/\//i.test(u)).slice(0, 3)
    : []
  if (sitemapOk === null) {
    const extra = await Promise.all(declared.map((u) => fetchFile(u, 200_000)))
    sitemapTries.push(...extra)
    if (extra.some(isSitemapXml)) sitemapOk = true
  }
  if (sitemapOk === null) {
    // Nenhuma tentativa valida: "nao" so se algum servidor respondeu; se tudo falhou na rede, n/d.
    if (sitemapTries.some((r) => r.ok)) sitemapOk = false
    else if (declared.length) sitemapOk = true // declarado no robots e inacessivel agora: nao penaliza
  }

  // https / http->https
  let https: Tri = null
  if (home.ok) {
    https = home.finalUrl.startsWith('https://')
  } else {
    const plain = await safeFetch(`http://${host}/`, { timeoutMs: 4000, maxBytes: 1000 })
    https = plain.ok ? false : null
  }
  if (https === true && httpProbe.ok) {
    const toHttps = httpProbe.status >= 300 && httpProbe.status < 400 && /^https:/i.test(httpProbe.location ?? '')
    if (!toHttps && httpProbe.status >= 200 && httpProbe.status < 300) https = false
  }

  // www/apex: coerente quando UM dos dois hosts redireciona para o outro, em QUALQUER sentido
  // (raiz->www ou www->raiz). Incoerente so se os dois servem conteudo direto.
  let wwwCoherent: Tri = null
  if (altProbe.ok) {
    if (altProbe.status >= 300 && altProbe.status < 400 && altProbe.location) {
      // alternativo redireciona: precisa cair no host onde a home respondeu
      try {
        wwwCoherent = new URL(altProbe.location).hostname === canonHost
      } catch {
        wwwCoherent = null
      }
    } else if (altProbe.status >= 400) {
      wwwCoherent = true // alternativo nao serve nada: sem conflito
    } else if (home.ok) {
      // alternativo serve direto: so ha coerencia se a home foi redirecionada PARA ele (raiz->www)
      wwwCoherent = canonHost.toLowerCase() === altHost.toLowerCase()
    }
  } else if (home.ok) {
    wwwCoherent = true // alternativo nao responde: sem conflito
  }

  return {
    input: host,
    host,
    reachable,
    https,
    wwwCoherent,
    robots: { found: robotsFound, crawlers },
    llmsTxt: existsAsText(llms, 10),
    llmsFullTxt: existsAsText(llmsFull, 10),
    sitemap: sitemapOk,
    home: reachable && /html/i.test(home.contentType || 'html') ? parseHome(home.body) : null,
  }
}
