import 'server-only'
import http from 'node:http'
import https from 'node:https'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'
import type { Readable } from 'node:stream'
import { assertPublicHostname, resolvePublic } from './url-safety'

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
      // IP validado e FIXADO na conexao (sem 2a resolucao de DNS): mata o DNS rebinding (TOCTOU).
      // IPv4 primeiro e, se a conexao falhar, tenta o proximo IP ja validado: o ambiente serverless nao tem rota IPv6
      // e um host dual-stack com AAAA na frente ficaria "inacessivel" se so o primeiro endereco fosse tentado.
      const addrs = (await resolvePublic(u.hostname)).sort((a, b) => a.family - b.family)
      let res: PinnedRes | null = null
      let lastErr: unknown
      for (const addr of addrs) {
        try {
          res = await pinnedGet(u, addr, signal)
          break
        } catch (err) {
          lastErr = err
          if (signal.aborted) break
        }
      }
      if (!res) throw lastErr instanceof Error ? lastErr : new Error('conexao falhou')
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
    return fail(describeError(err))
  }
}

/** Mensagem + codigo de sistema (ECONNRESET, ETIMEDOUT, ERR_TLS_*...): sem o codigo, "fetch failed" e
 * "The operation was aborted" escondem se foi timeout, reset pelo WAF ou handshake TLS. */
function describeError(err: unknown): string {
  if (!(err instanceof Error)) return 'erro'
  const e = err as Error & { code?: string; cause?: { code?: string } }
  const code = e.code ?? e.cause?.code
  return code && !err.message.includes(code) ? `${code}: ${err.message}` : err.message
}

interface PinnedRes {
  status: number
  headers: { get(name: string): string | null }
  stream: Readable
}

/** GET http(s) conectando no IP ja validado (lookup customizado), mantendo Host/SNI do dominio. */
function pinnedGet(u: URL, addr: { address: string; family: 4 | 6 }, signal: AbortSignal): Promise<PinnedRes> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'http:' ? http : https
    const req = mod.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || undefined,
        path: u.pathname + u.search,
        method: 'GET',
        servername: u.hostname,
        signal,
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,text/plain,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
          'Accept-Encoding': 'gzip, deflate, br',
        },
        lookup: (_h, opts, cb) => {
          // Node 20+ pode pedir {all:true}
          if ((opts as { all?: boolean })?.all) (cb as unknown as (e: null, a: unknown) => void)(null, [{ address: addr.address, family: addr.family }])
          else cb(null, addr.address, addr.family)
        },
      },
      (res) => {
        const enc = String(res.headers['content-encoding'] ?? '').toLowerCase()
        let stream: Readable = res
        if (enc.includes('br')) stream = res.pipe(createBrotliDecompress())
        else if (enc.includes('gzip')) stream = res.pipe(createGunzip())
        else if (enc.includes('deflate')) stream = res.pipe(createInflate())
        if (stream !== res) stream.on('error', () => {})
        resolve({
          status: res.statusCode ?? 0,
          headers: { get: (n: string) => { const v = res.headers[n.toLowerCase()]; return Array.isArray(v) ? v[0]! : (v ?? null) } },
          stream,
        })
      },
    )
    req.on('error', reject)
    req.end()
  })
}

async function readCapped(res: PinnedRes, maxBytes: number): Promise<string> {
  const chunks: Buffer[] = []
  let total = 0
  try {
    for await (const c of res.stream) {
      const b = Buffer.isBuffer(c) ? c : Buffer.from(c)
      chunks.push(b)
      total += b.length
      if (total >= maxBytes) break
    }
  } catch {
    /* corpo truncado/erro de descompressao: usa o que veio */
  }
  res.stream.destroy()
  return Buffer.concat(chunks).toString('utf8').slice(0, maxBytes)
}
