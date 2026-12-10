import { NextResponse } from 'next/server'
import { formatBRL, premiumEnabled, priceFor } from '@/lib/aeo/premium/config'
import { rateHit } from '@/lib/aeo/premium/ratelimit'
import { getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

/** Valida o codigo promocional e devolve o preco que sera cobrado. Nunca ecoa o codigo esperado. */
export async function POST(req: Request) {
  if (!premiumEnabled()) return NextResponse.json({ error: 'indisponível' }, { status: 503 })
  if (!(await rateHit('promo-ip', getClientIp(req), 8, 60)).allowed) return NextResponse.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 })
  const body = (await req.json().catch(() => ({}))) as { code?: unknown }
  const p = priceFor(typeof body.code === 'string' ? body.code.slice(0, 60) : '')
  return NextResponse.json({ valid: p.promoApplied, free: p.promoApplied && p.cents === 0, price: formatBRL(p.cents), fullPrice: formatBRL(p.full) })
}
