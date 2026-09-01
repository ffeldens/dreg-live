import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/require-admin'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

/** Lista sessoes com contadores, para o painel /admin. */
export async function GET() {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const supabase = getSupabaseAdminClient()

  const { data: sessions, error } = await supabase
    .from('sessions')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const { data: counts, error: countsError } = await supabase
    .from('responses')
    .select('session_id, email_sent')

  if (countsError) {
    return NextResponse.json({ error: countsError.message }, { status: 500 })
  }

  const bySession = new Map<string, { total: number; emailPending: number }>()
  for (const row of counts ?? []) {
    const entry = bySession.get(row.session_id) ?? { total: 0, emailPending: 0 }
    entry.total += 1
    if (!row.email_sent) entry.emailPending += 1
    bySession.set(row.session_id, entry)
  }

  const result = (sessions ?? []).map((s) => ({
    ...s,
    respondents: bySession.get(s.id)?.total ?? 0,
    emailPending: bySession.get(s.id)?.emailPending ?? 0,
  }))

  return NextResponse.json({ sessions: result })
}

interface SessionActionBody {
  action: 'create' | 'open' | 'close' | 'select' | 'clear-test' | 'set-benchmark'
  slug?: string
  title?: string
  sessionId?: string
  audienceType?: string
  city?: string
  eventDate?: string // 'YYYY-MM-DD'
  clientName?: string
  inBenchmark?: boolean
}

export async function POST(req: Request) {
  const unauthorized = await requireAdmin()
  if (unauthorized) return unauthorized

  const body = (await req.json().catch(() => null)) as SessionActionBody | null
  if (!body?.action) {
    return NextResponse.json({ error: 'Acao obrigatoria.' }, { status: 400 })
  }

  const supabase = getSupabaseAdminClient()

  switch (body.action) {
    case 'create': {
      if (!body.slug || !body.title) {
        return NextResponse.json({ error: 'slug e title sao obrigatorios.' }, { status: 400 })
      }
      // audience_type e city sao obrigatorios pra sessoes reais (o
      // benchmark vira uma media sem significado sem eles) - mas nao
      // travamos sessoes 'teste-*' sem eles, pra nao atrapalhar testes
      // rapidos e scripts existentes (ex.: scripts/load-test.mjs).
      const isTestSlug = body.slug.startsWith('teste-')
      if (!isTestSlug && (!body.audienceType?.trim() || !body.city?.trim())) {
        return NextResponse.json(
          { error: 'audience_type e city sao obrigatorios (menos pra sessoes teste-*).' },
          { status: 400 },
        )
      }
      const { data, error } = await supabase
        .from('sessions')
        .insert({
          slug: body.slug,
          title: body.title,
          is_open: true,
          audience_type: body.audienceType?.trim() || null,
          city: body.city?.trim() || null,
          event_date: body.eventDate || null,
          client_name: body.clientName?.trim() || null,
          in_benchmark: body.inBenchmark ?? !isTestSlug,
        })
        .select('*')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ session: data })
    }

    case 'open':
    case 'close': {
      if (!body.sessionId) {
        return NextResponse.json({ error: 'sessionId obrigatorio.' }, { status: 400 })
      }
      const { data, error } = await supabase
        .from('sessions')
        .update({ is_open: body.action === 'open' })
        .eq('id', body.sessionId)
        .select('*')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ session: data })
    }

    case 'select': {
      if (!body.sessionId) {
        return NextResponse.json({ error: 'sessionId obrigatorio.' }, { status: 400 })
      }
      // So uma sessao ativa por vez: desmarca todas, depois marca a escolhida.
      const { error: clearError } = await supabase
        .from('sessions')
        .update({ is_active: false })
        .eq('is_active', true)
      if (clearError) return NextResponse.json({ error: clearError.message }, { status: 500 })

      const { data, error } = await supabase
        .from('sessions')
        .update({ is_active: true })
        .eq('id', body.sessionId)
        .select('*')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ session: data })
    }

    case 'set-benchmark': {
      if (!body.sessionId || typeof body.inBenchmark !== 'boolean') {
        return NextResponse.json(
          { error: 'sessionId e inBenchmark sao obrigatorios.' },
          { status: 400 },
        )
      }
      const { data, error } = await supabase
        .from('sessions')
        .update({ in_benchmark: body.inBenchmark })
        .eq('id', body.sessionId)
        .select('*')
        .single()
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ session: data })
    }

    case 'clear-test': {
      const { error } = await supabase.from('sessions').delete().like('slug', 'teste-%')
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      return NextResponse.json({ ok: true })
    }

    default:
      return NextResponse.json({ error: 'Acao desconhecida.' }, { status: 400 })
  }
}
