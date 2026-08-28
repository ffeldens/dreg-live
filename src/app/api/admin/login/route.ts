import { NextResponse } from 'next/server'
import { checkPassword, setAdminCookie } from '@/lib/admin-auth'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const password = typeof body?.password === 'string' ? body.password : ''

  if (!checkPassword(password)) {
    return NextResponse.json({ error: 'Senha incorreta.' }, { status: 401 })
  }

  await setAdminCookie()
  return NextResponse.json({ ok: true })
}
