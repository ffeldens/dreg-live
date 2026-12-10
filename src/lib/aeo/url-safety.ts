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

/** Expande IPv6 (inclusive com IPv4 embutido no fim) para 8 grupos de 16 bits; null se invalido. */
function expandIPv6(ip: string): number[] | null {
  let v = ip.toLowerCase().split('%')[0]!
  const v4 = v.match(/(\d+\.\d+\.\d+\.\d+)$/)
  if (v4) {
    const o = v4[1]!.split('.').map(Number)
    v = v.slice(0, -v4[1]!.length) + ((o[0]! << 8) | o[1]!).toString(16) + ':' + ((o[2]! << 8) | o[3]!).toString(16)
  }
  const halves = v.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const fill = 8 - head.length - tail.length
  if ((halves.length === 1 && fill !== 0) || fill < 0) return null
  const groups = [...head, ...Array(halves.length === 2 ? fill : 0).fill('0'), ...tail].map((g) => parseInt(g, 16))
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null
}

function isPrivateIPv6(ip: string): boolean {
  const g = expandIPv6(ip)
  if (!g) return true
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g as [number, number, number, number, number, number, number, number]
  const v4of = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`
  if (g.every((x) => x === 0) || (g.slice(0, 7).every((x) => x === 0) && g7 === 1)) return true // :: e ::1
  // ::ffff:a.b.c.d (IPv4-mapped) e ::a.b.c.d (compativel): vale a regra do IPv4 embutido
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0xffff || g5 === 0)) return isPrivateIPv4(v4of(g6, g7))
  if (g0 === 0x64 && g1 === 0xff9b) return true // NAT64 64:ff9b::/96 e 64:ff9b:1::/48
  if (g0 === 0x2002) return true // 6to4
  if (g0 === 0x2001 && g1 === 0) return true // Teredo
  if (g0 === 0x2001 && g1 === 0xdb8) return true // documentacao
  return (g0 & 0xfe00) === 0xfc00 || (g0 & 0xffc0) === 0xfe80 || (g0 & 0xff00) === 0xff00
}

export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return isPrivateIPv4(ip)
  if (kind === 6) return isPrivateIPv6(ip)
  return true
}

/** Resolve o DNS e recusa se qualquer endereco for interno. Devolve o enderecos para fixar na conexao. */
export async function resolvePublic(hostname: string): Promise<{ address: string; family: 4 | 6 }[]> {
  const addrs = await lookup(hostname, { all: true })
  if (!addrs.length) throw new UnsafeUrlError('Dominio sem endereco.')
  for (const a of addrs) {
    if (isPrivateAddress(a.address)) throw new UnsafeUrlError('Endereco interno nao permitido.')
  }
  return addrs.map((a) => ({ address: a.address, family: a.family as 4 | 6 }))
}

export async function assertPublicDns(hostname: string): Promise<void> {
  await resolvePublic(hostname)
}
