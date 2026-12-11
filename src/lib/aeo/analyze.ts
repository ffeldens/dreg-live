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

// Calibrado com medicao: no parkindigo.com.br (WordPress/PHP) o 404 de /llms-full.txt, que nao tem cache,
// levou p50 0,43s, p90 4,0s e max 4,6s em 30 pedidos sequenciais de um IP residencial, e estourou 2x6s numa
// rodada concorrente. Com 6s o rabo da latencia virava n/d; a ultima tentativa ganha folga maior.
const FILE_TIMEOUT_MS = 8000
const FILE_LAST_TIMEOUT_MS = 12000

/** Ajustes de rede da analise (exportado para os testes zerarem esperas). */
export const fetchTuning = {
  /** esperas antes da 2a e da 3a tentativa (rede falhou, 429 ou 5xx) */
  backoffMs: [300, 900],
  /** arquivos auxiliares simultaneos por site: rajada de 5 pedidos do mesmo IP pode acionar rate limit/WAF */
  concurrency: 2,
  /** intervalo entre o inicio de pedidos consecutivos */
  staggerMs: 100,
  /** orcamento total da analise de UM site (o lote do pipeline tem ~54s) */
  budgetMs: 38_000,
}

interface Ctx { host: string; deadline: number }

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const anomalous = (r: FetchResult) => !r.ok || r.status === 429 || r.status >= 500

/** Uma linha JSON por falha/anomalia de fetch (host, fase, arquivo, tentativa, erro, duracao):
 * e o que permite diagnosticar "n/d" em producao sem reproduzir. */
function logFetch(ctx: Ctx, phase: string, url: string, attempt: number, r: FetchResult, ms: number) {
  let target = ''
  let path = url
  try { const u = new URL(url); target = u.hostname; path = u.pathname } catch { /* mantem url */ }
  console.warn(JSON.stringify({
    evt: 'aeo.fetch', host: ctx.host, target, phase, path, attempt,
    ok: r.ok, status: r.status, error: r.error ?? null, finalUrl: r.finalUrl, ms,
  }))
}

/** Busca um arquivo auxiliar (robots, llms, sitemap) com ate 3 tentativas e backoff quando a checagem
 * falha (rede, 429, 5xx): sob carga ou rate limit do site, uma falha isolada virava "n/d" e derrubava a
 * nota de um site saudavel. 404 e demais 4xx sao resposta do servidor e nao repetem. Respeita o
 * orcamento da analise (ctx.deadline). */
async function fetchFile(ctx: Ctx, phase: string, url: string, maxBytes: number): Promise<FetchResult> {
  const attempts = fetchTuning.backoffMs.length + 1
  let last!: FetchResult
  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      const wait = fetchTuning.backoffMs[i - 1]!
      if (ctx.deadline - Date.now() < wait + 1500) break // sem tempo para outra tentativa util
      await sleep(wait)
    }
    const cap = i === attempts - 1 && attempts > 2 ? FILE_LAST_TIMEOUT_MS : FILE_TIMEOUT_MS
    const timeoutMs = Math.max(1000, Math.min(cap, ctx.deadline - Date.now()))
    const t0 = Date.now()
    last = await safeFetch(url, { timeoutMs, maxBytes })
    if (!anomalous(last)) return last
    logFetch(ctx, phase, url, i + 1, last, Date.now() - t0)
  }
  return last
}

/** Roda as tarefas com no maximo `limit` simultaneas e `staggerMs` entre inicios; resultados na ordem. */
async function runLimited<T>(tasks: Array<() => Promise<T>>, limit: number, staggerMs: number): Promise<T[]> {
  const out = new Array<T>(tasks.length)
  let next = 0
  const worker = async (w: number) => {
    if (w > 0 && staggerMs > 0) await sleep(staggerMs * w)
    while (next < tasks.length) {
      const i = next++
      out[i] = await tasks[i]!()
      if (next < tasks.length && staggerMs > 0) await sleep(staggerMs)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, (_, w) => worker(w)))
  return out
}

const isSitemapXml = (r: FetchResult) =>
  r.ok && r.status >= 200 && r.status < 300 && /<(urlset|sitemapindex)\b/i.test(r.body)

export async function analyzeSite(origin: URL): Promise<SiteAnalysis> {
  const host = origin.hostname
  const base = `https://${host}`
  const altHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`
  const t0 = Date.now()
  const ctx: Ctx = { host, deadline: t0 + fetchTuning.budgetMs }

  // Fase 1: home e sondas de redirecionamento (definem a origem canonica).
  const [home, httpProbe, altProbe] = await Promise.all([
    safeFetch(`${base}/`, { timeoutMs: 5000 }),
    safeFetch(`http://${host}/`, { timeoutMs: 4000, maxBytes: 1000, maxRedirects: 0 }),
    safeFetch(`https://${altHost}/`, { timeoutMs: 4000, maxBytes: 1000, maxRedirects: 0 }),
  ])

  const reachable = home.ok && home.status >= 200 && home.status < 400
  const tHome = Date.now() - t0
  if (!home.ok) logFetch(ctx, 'home', `${base}/`, 1, home, tHome)
  if (!httpProbe.ok) logFetch(ctx, 'probe-http', `http://${host}/`, 1, httpProbe, tHome)
  if (!altProbe.ok) logFetch(ctx, 'probe-alt', `https://${altHost}/`, 1, altProbe, tHome)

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

  // Fase 2: arquivos, com concorrencia limitada (ordem = prioridade: o que mais pesa na nota vem primeiro).
  const files = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/sitemap_index.xml', '/llms-full.txt']
  const limits = [300_000, 200_000, 200_000, 200_000, 50_000]
  const [robots, sitemap, llms, sitemapIndex, llmsFull] = (await runLimited(
    files.map((f, i) => () => fetchFile(ctx, 'files', `${canon}${f}`, limits[i]!)),
    fetchTuning.concurrency,
    fetchTuning.staggerMs,
  )) as [FetchResult, FetchResult, FetchResult, FetchResult, FetchResult]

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
    const extra = await runLimited(declared.map((u) => () => fetchFile(ctx, 'sitemap-declared', u, 200_000)), fetchTuning.concurrency, fetchTuning.staggerMs)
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

  const st = (r: FetchResult) => (r.ok ? r.status : `ERR ${r.error ?? ''}`.trim())
  console.info(JSON.stringify({
    evt: 'aeo.analyze', host, canon, ms: Date.now() - t0, homeMs: tHome,
    home: st(home), robots: st(robots), sitemap: st(sitemap), sitemapIndex: st(sitemapIndex), llms: st(llms), llmsFull: st(llmsFull),
  }))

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
