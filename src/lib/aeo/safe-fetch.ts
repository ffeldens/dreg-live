import 'server-only'
import { assertPublicDns, assertPublicHostname } from './url-safety'

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

export interface FetchResult {
  ok: boolean // rede ok (recebeu resposta HTTP)
  status: number
  finalUrl: string
  location: string | null // so quando maxRedirects esgotou numa 3xx
  contentType: string
  body: string
  error?: string
}

interface Opts {
  timeoutMs: number
  maxBytes?: number
  maxRedirects?: number
}

/** fetch com timeout total, redirects manuais revalidados (anti-SSRF) e
 * corpo limitado. Nunca lanca: erro vira { ok: false }. */
export async function safeFetch(startUrl: string, opts: Opts): Promise<FetchResult> {
  const maxBytes = opts.maxBytes ?? 1_000_000
  const maxRedirects = opts.maxRedirects ?? 5
  const signal = AbortSignal.timeout(opts.timeoutMs)
  let current = startUrl
  const fail = (error: string): FetchResult => ({
    ok: false, status: 0, finalUrl: current, location: null, contentType: '', body: '', error,
  })

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const u = new URL(current)
      assertPublicHostname(u)
      await assertPublicDns(u.hostname)
      const res = await fetch(current, {
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,text/plain,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        },
      })
      const loc = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && loc) {
        if (hop === maxRedirects) {
          return { ok: true, status: res.status, finalUrl: current, location: new URL(loc, current).toString(), contentType: '', body: '' }
        }
        current = new URL(loc, current).toString()
        continue
      }
      const body = await readCapped(res, maxBytes)
      return {
        ok: true,
        status: res.status,
        finalUrl: current,
        location: null,
        contentType: res.headers.get('content-type') ?? '',
        body,
      }
    }
    return fail('redirects demais')
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'erro')
  }
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (total < maxBytes) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.length
  }
  reader.cancel().catch(() => {})
  return Buffer.concat(chunks).toString('utf8')
}
