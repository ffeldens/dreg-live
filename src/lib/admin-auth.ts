import 'server-only'
import { cookies } from 'next/headers'

const COOKIE_NAME = 'dreg_admin'

function cookieValue(): string {
  const password = process.env.ADMIN_PASSWORD || ''
  // Nao guardamos a senha em texto puro num cookie legivel indefinidamente
  // sem necessidade - mas para uma demo de palco com sessao curta, um
  // valor derivado simples e suficiente (nao ha auth real exigida no PRD).
  return Buffer.from(`dreg:${password}`).toString('base64')
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return false
  const store = await cookies()
  const cookie = store.get(COOKIE_NAME)?.value
  return cookie === cookieValue()
}

export async function setAdminCookie() {
  const store = await cookies()
  store.set(COOKIE_NAME, cookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 12, // 12h - suficiente para o dia do evento
  })
}

export async function clearAdminCookie() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}

export function checkPassword(input: string): boolean {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return false
  return input === password
}
