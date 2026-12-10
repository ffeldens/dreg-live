import 'server-only'
import { timingSafeEqual } from 'node:crypto'
import { adminToken } from './config'

function safeEq(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Bearer <AEO_ADMIN_TOKEN>. Sem a env configurada, nega tudo. */
export function isAdmin(req: Request): boolean {
  const t = adminToken()
  if (!t) return false
  const h = req.headers.get('authorization') ?? ''
  return h.startsWith('Bearer ') && safeEq(h.slice(7), t)
}

/** Cron da Vercel manda Bearer CRON_SECRET; aceita tambem o token admin. */
export function isCron(req: Request): boolean {
  const s = (process.env.CRON_SECRET || '').trim()
  const h = req.headers.get('authorization') ?? ''
  if (s && h.startsWith('Bearer ') && safeEq(h.slice(7), s)) return true
  return isAdmin(req)
}
