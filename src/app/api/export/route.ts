import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/require-admin'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { QUESTION_IDS } from '@/lib/questions'

export const runtime = 'nodejs'

const CSV_SEP = ';'

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(CSV_SEP) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/** Exporta CSV completo (respostas + leads) de uma sessao - admin only. */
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
    .from('export_full')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const header = [
    'response_id',
    'session_slug',
    'created_at',
    'name',
    'email',
    'whatsapp',
    'company',
    'role',
    'consent',
    ...QUESTION_IDS,
    'open_answer',
    'score_overall',
    'score_d',
    'score_r',
    'score_e',
    'score_g',
    'bottleneck',
    'hidden',
    'email_sent',
  ]

  const rows = (data ?? []).map((r) => {
    const answers = (r.answers ?? {}) as Record<string, number>
    return [
      r.response_id,
      r.session_slug,
      r.created_at,
      r.name,
      r.email,
      r.whatsapp,
      r.company,
      r.role,
      r.consent,
      ...QUESTION_IDS.map((id) => answers[id] ?? ''),
      r.open_answer,
      r.score_overall,
      r.score_d,
      r.score_r,
      r.score_e,
      r.score_g,
      r.bottleneck,
      r.hidden,
      r.email_sent,
    ]
  })

  const lines = [header, ...rows].map((row) => row.map(csvEscape).join(CSV_SEP))
  const csv = lines.join('\r\n')

  // BOM UTF-8 para o Excel PT-BR reconhecer acentuacao corretamente.
  const bom = '﻿'
  const body = bom + csv

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="dreg-diagnostico-${sessionId}.csv"`,
    },
  })
}
