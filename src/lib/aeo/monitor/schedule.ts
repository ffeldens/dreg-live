import type { SubscriptionRow } from './types'

const DAY = 86_400_000

/** Soma meses em UTC; dia 31 em mes curto cai no ultimo dia do mes (31/jan + 1 = 28/fev). */
export function addMonthsUtc(d: Date, months: number): Date {
  const out = new Date(d.getTime())
  const day = out.getUTCDate()
  out.setUTCDate(1)
  out.setUTCMonth(out.getUTCMonth() + months)
  const last = new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate()
  out.setUTCDate(Math.min(day, last))
  return out
}

/**
 * Proxima re-medicao: +1 mes a partir da data prevista (nao de "agora", para nao acumular atraso).
 * Se o cron ficou parado e ja passou de mais de um mes, pula os meses perdidos em vez de rodar em rajada.
 */
export function advanceNextRun(prev: Date, now: Date): Date {
  let next = addMonthsUtc(prev, 1)
  while (next.getTime() <= now.getTime()) next = addMonthsUtc(next, 1)
  return next
}

/**
 * Elegivel para re-medir: ativa, com data vencida e sem fim agendado antes (ou ate 1 dia depois) dessa data.
 * past_due (cobranca falhou) e canceled nao rodam.
 */
export function isDue(sub: Pick<SubscriptionRow, 'status' | 'next_run_at' | 'cancel_at'>, now: Date): boolean {
  if (sub.status !== 'active' || !sub.next_run_at) return false
  const next = new Date(sub.next_run_at).getTime()
  if (next > now.getTime()) return false
  if (sub.cancel_at && new Date(sub.cancel_at).getTime() <= next + DAY) return false
  return true
}
