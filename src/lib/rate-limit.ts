import 'server-only'

/**
 * Limite leve anti-abuso por IP em /api/submit.
 *
 * IMPORTANTE - por que o limite e alto: este app roda com toda a plateia
 * no MESMO wi-fi do evento, ou seja, possivelmente 50-200 respondentes
 * batendo em /api/submit a partir do MESMO IP publico (NAT do local), com
 * pico nos primeiros minutos (PRD secao 2 e 10). Um limite pensado para
 * "1 usuario, 1 IP" (ex.: 5 envios/10min) derrubaria a sala inteira no
 * cenario real. Por isso o limite aqui e alto o suficiente para nunca
 * incomodar humanos (mesmo em rajada de wi-fi compartilhado) e so pega
 * flood automatizado (dezenas de requests por segundo do mesmo IP, tipo
 * um script de teste de carga mal comportado).
 *
 * Contagem em memoria (Map) - instancias serverless da Vercel sao
 * efemeras e nao compartilham estado entre si, entao isto e best-effort
 * por instancia, nao um limite global exato. Aceitavel para um filtro
 * "leve" de anti-abuso (nao e a linha de defesa contra ataque serio).
 */

const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 40
const MAX_TRACKED_IPS = 5000

const hits = new Map<string, number[]>()

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds?: number
}

export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now()
  const timestamps = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)

  if (timestamps.length >= MAX_PER_WINDOW) {
    const oldest = timestamps[0]!
    const retryAfterSeconds = Math.ceil((WINDOW_MS - (now - oldest)) / 1000)
    return { allowed: false, retryAfterSeconds }
  }

  timestamps.push(now)
  hits.set(ip, timestamps)

  // Mapa e efemero (reinicia a cada cold start) mas evita crescer sem
  // limite numa instancia quente e de vida longa.
  if (hits.size > MAX_TRACKED_IPS) hits.clear()

  return { allowed: true }
}

/** Extrai o IP do cliente dos headers que a Vercel/edge network define. */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]!.trim()
  return req.headers.get('x-real-ip') || 'unknown'
}
