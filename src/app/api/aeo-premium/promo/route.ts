import { NextResponse } from 'next/server'
import { formatBRL, premiumEnabled, priceFor } from '@/lib/aeo/premium/config'
import { getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

// Limite proprio (nao divide o balde do /order): anti forca bruta do codigo. Best-effort por instancia.
const hits = new Map<string, number[]>()
function allowed(ip: string): boolean {
  const now = Date.now()
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  arr.push(now)
  hits.set(ip, arr)
  if (hits.size > 2000) hits.clear()
  return arr.length <= 8
}

/** Valida o codigo promocional e devolve o preco que sera cobrado. Nunca ecoa o codigo esperado. */
export async function POST(req: Request) {
  if (!premiumEnabled()) return NextResponse.json({ error: 'indisponível' }, { status: 503 })
  if (!allowed(getClientIp(req))) return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 })
  const body = (await req.json().catch(() => ({}))) as { code?: unknown }
  const p = priceFor(typeof body.code === 'string' ? body.code.slice(0, 60) : '')
  return NextResponse.json({ valid: p.promoApplied, free: p.promoApplied && p.cents === 0, price: formatBRL(p.cents), fullPrice: formatBRL(p.full) })
}
