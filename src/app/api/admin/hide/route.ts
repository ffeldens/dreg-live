import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/require-admin'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

/** Oculta/reexibe uma resposta individual da nuvem/telao. */
export async function POST(req: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const body = (await req.json().catch(() => null)) as
    | { responseId?: string; hidden?: boolean }
    | null
  if (!body?.responseId || typeof body.hidden !== 'boolean') {
    return NextResponse.json({ error: 'responseId e hidden sao obrigatorios.' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()
  const { error } = await supabase
    .from('responses')
    .update({ hidden: body.hidden })
    .eq('id', body.responseId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
