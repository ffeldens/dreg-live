import 'server-only'
import { NextResponse } from 'next/server'
import { isAdminAuthenticated } from './admin-auth'

/** Retorna uma resposta 401 se o cookie de admin nao for valido, ou null se ok. */
export async function requireAdmin(): Promise<NextResponse | null> {
  const ok = await isAdminAuthenticated()
  if (!ok) {
    return NextResponse.json({ error: 'Nao autenticado.' }, { status: 401 })
  }
  return null
}
