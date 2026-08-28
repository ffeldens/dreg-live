import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/require-admin'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

/** Lista respostas (com a aberta) de uma sessao, para o admin ocultar individualmente. */
export async function GET(req: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const { searchParams } = new URL(req.url)
  const sessionId = searchParams.get('sessionId')
  if (!sessionId) {
    return NextResponse.json({ error: 'sessionId obrigatorio.' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()
  const { data, error } = await supabase
    .from('responses')
    .select('id, open_answer, score_overall, bottleneck, hidden, email_sent, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ responses: data ?? [] })
}
