import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/require-admin'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { sendResultEmail } from '@/lib/email'

export const runtime = 'nodejs'

/** Reenvia e-mails pendentes (email_sent = false) de uma sessao. */
export async function POST(req: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const body = (await req.json().catch(() => null)) as { sessionId?: string } | null
  if (!body?.sessionId) {
    return NextResponse.json({ error: 'sessionId obrigatorio.' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()

  const { data: pending, error } = await supabase
    .from('responses')
    .select('id, score_overall, score_d, score_r, score_e, score_g, bottleneck')
    .eq('session_id', body.sessionId)
    .eq('email_sent', false)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!pending || pending.length === 0) {
    return NextResponse.json({ sent: 0, failed: 0 })
  }

  const ids = pending.map((r) => r.id)
  const { data: leads, error: leadsError } = await supabase
    .from('leads')
    .select('response_id, name, email')
    .in('response_id', ids)

  if (leadsError) {
    return NextResponse.json({ error: leadsError.message }, { status: 500 })
  }

  const leadByResponse = new Map(leads?.map((l) => [l.response_id, l]) ?? [])

  let sent = 0
  let failed = 0

  for (const r of pending) {
    const lead = leadByResponse.get(r.id)
    if (!lead) {
      failed += 1
      continue
    }
    const ok = await sendResultEmail(lead.email, {
      resultId: r.id,
      name: lead.name,
      scoreOverall: r.score_overall,
      scoreD: r.score_d,
      scoreR: r.score_r,
      scoreE: r.score_e,
      scoreG: r.score_g,
      bottleneck: r.bottleneck,
    })
    if (ok) {
      sent += 1
      await supabase.from('responses').update({ email_sent: true }).eq('id', r.id)
    } else {
      failed += 1
    }
  }

  return NextResponse.json({ sent, failed })
}
