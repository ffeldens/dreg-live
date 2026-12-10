import 'server-only'
import { safeFetch } from '../safe-fetch'

export interface SiteBrief {
  host: string
  ok: boolean
  title: string
  meta: string
  siteName: string
  headings: string[]
  text: string
}

const dec = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
const REVEAL_UTIL = /^(?:[a-z0-9-]+:)+(?:block|flex|grid|inline|inline-block|inline-flex|table|contents)$|^d-(?:sm|md|lg|xl|xxl)-/i

/**
 * Elemento oculto de verdade: atributo `hidden`, aria-hidden="true", style display:none/visibility:hidden, ou
 * classe `hidden`/`d-none` SEM utilitario responsivo que o revele (`hidden md:block`). Nao casa `md:hidden`,
 * `hidden-xs`, `data-hidden` etc. (esconder so no mobile nao e texto escondido).
 */
function isHiddenAttrs(attrs: string): boolean {
  const bare = attrs.replace(/"[^"]*"|'[^']*'/g, '""')
  if (/(?:^|\s)hidden(?=[\s=/]|$)/i.test(bare)) return true
  if (/\baria-hidden\s*=\s*["']?true/i.test(attrs)) return true
  const style = attrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
  if (style && /(display\s*:\s*none|visibility\s*:\s*hidden)/i.test(style[1] ?? style[2] ?? '')) return true
  const cls = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
  if (cls) {
    const tokens = (cls[1] ?? cls[2] ?? '').split(/\s+/).filter(Boolean)
    if ((tokens.includes('hidden') || tokens.includes('d-none')) && !tokens.some((t) => REVEAL_UTIL.test(t))) return true
  }
  return false
}

/** Remove elementos ocultos (hidden, aria-hidden, display:none, visibility:hidden) com seu conteudo, contando profundidade. */
export function stripHidden(html: string): string {
  const tagRe = /<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi
  let out = ''
  let last = 0
  let m: RegExpExecArray | null
  let skip: { name: string; depth: number } | null = null
  while ((m = tagRe.exec(html))) {
    const [full, close, rawName, attrs] = m
    const name = rawName!.toLowerCase()
    if (skip) {
      if (name === skip.name && !VOID.has(name) && !attrs!.endsWith('/')) {
        if (close) skip.depth -= 1
        else skip.depth += 1
        if (skip.depth === 0) {
          skip = null
          last = m.index + full.length
        }
      }
      continue
    }
    if (!close && isHiddenAttrs(attrs!) && !VOID.has(name) && !attrs!.endsWith('/') && name !== 'html' && name !== 'body' && name !== 'head') {
      out += html.slice(last, m.index)
      skip = { name, depth: 1 }
    }
  }
  return skip ? out : out + html.slice(last)
}

export function briefFromHtml(host: string, rawHtml: string): SiteBrief {
  const html = stripHidden(rawHtml)
  const title = dec((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim())
  const metaTag = (re: RegExp) => {
    for (const t of html.match(/<meta\b[^>]*>/gi) ?? []) if (re.test(t)) return dec(t.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i)?.[2] ?? t.match(/content\s*=\s*'([^']*)'/i)?.[1] ?? '')
    return ''
  }
  const headings = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((m) => dec(m[1]!.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))
    .filter(Boolean)
    .slice(0, 15)
  const text = dec(
    html
      .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2500)
  return {
    host,
    ok: true,
    title,
    meta: metaTag(/name\s*=\s*["']description["']/i),
    siteName: metaTag(/property\s*=\s*["']og:site_name["']/i),
    headings,
    text,
  }
}

export async function fetchBrief(host: string): Promise<SiteBrief> {
  const r = await safeFetch(`https://${host}/`, { timeoutMs: 6000, maxBytes: 400_000 })
  if (!r.ok || r.status >= 400 || !/html/i.test(r.contentType || 'html')) {
    return { host, ok: false, title: '', meta: '', siteName: '', headings: [], text: '' }
  }
  return briefFromHtml(host, r.body)
}
