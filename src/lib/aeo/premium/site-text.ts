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

export function briefFromHtml(host: string, html: string): SiteBrief {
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
