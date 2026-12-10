import 'server-only'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

/**
 * Protecao SSRF da ferramenta /aeo-geo: so http/https, portas 80/443,
 * hostname publico (com ponto, nunca IP literal) e DNS que NAO resolva
 * para faixa privada/loopback/link-local. Validado em cada redirect.
 */

export class UnsafeUrlError extends Error {}

/** Normaliza o que o usuario digitou para a origem https://host. */
export function normalizeSiteInput(raw: string): URL {
  let value = raw.trim()
  if (!value || value.length > 300) throw new UnsafeUrlError('URL vazia ou longa demais.')
  const scheme = value.match(/^([a-z][a-z0-9+.-]*):\/\//i)
  if (scheme) {
    if (!/^https?$/i.test(scheme[1]!)) throw new UnsafeUrlError('Use apenas http ou https.')
  } else {
    value = `https://${value}`
  }
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new UnsafeUrlError('URL invalida.')
  }
  assertPublicHostname(url)
  // Analisamos sempre a home em https; o teste http->https e feito a parte.
  return new URL(`https://${url.hostname}/`)
}

export function assertPublicHostname(url: URL): void {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Protocolo nao permitido.')
  }
  if (url.username || url.password) throw new UnsafeUrlError('URL com credenciais nao permitida.')
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new UnsafeUrlError('Porta nao permitida.')
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (isIP(host) || host.startsWith('[')) throw new UnsafeUrlError('IP nao permitido.')
  if (!host.includes('.')) throw new UnsafeUrlError('Dominio invalido.')
  if (/\.(local|localhost|internal|intranet|lan|home|corp|test|invalid)$/.test(host)) {
    throw new UnsafeUrlError('Dominio nao permitido.')
  }
}

function isPrivateIPv4(ip: string): boolean {
  const p = ip.split('.').map(Number)
  const [a, b] = [p[0]!, p[1]!]
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase()
  if (v === '::' || v === '::1') return true
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPrivateIPv4(mapped[1]!)
  if (v.startsWith('::ffff:')) return true
  return /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff')
}

export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return isPrivateIPv4(ip)
  if (kind === 6) return isPrivateIPv6(ip)
  return true
}

/** Resolve o DNS e recusa se qualquer endereco for interno. */
export async function assertPublicDns(hostname: string): Promise<void> {
  const addrs = await lookup(hostname, { all: true })
  if (!addrs.length) throw new UnsafeUrlError('Dominio sem endereco.')
  for (const a of addrs) {
    if (isPrivateAddress(a.address)) throw new UnsafeUrlError('Endereco interno nao permitido.')
  }
}
