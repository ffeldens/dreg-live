import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { submitSchema } from '@/lib/validation'
import { computeScores } from '@/lib/scoring'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { sendResultEmail } from '@/lib/email'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

interface ExistingResponse {
  id: string
  completed: boolean
  score_overall: number
  score_d: number
  score_r: number
  score_e: number
  score_g: number
  bottleneck: string
  email_sent: boolean
}

/** Busca uma resposta ja gravada com este client_id - pode ser uma linha
 * parcial (10 likert respondidos via /api/partial, completed=false) ou uma
 * ja concluida (retry idempotente, completed=true). */
async function findResponseByClientId(
  supabase: SupabaseClient,
  clientId: string,
): Promise<ExistingResponse | null> {
  const { data } = await supabase
    .from('responses')
    .select('id, completed, score_overall, score_d, score_r, score_e, score_g, bottleneck, email_sent')
    .eq('client_id', clientId)
    .maybeSingle()

  return (data as ExistingResponse) ?? null
}

function toResultPayload(existing: ExistingResponse) {
  return {
    id: existing.id,
    emailSent: existing.email_sent,
    scoreOverall: existing.score_overall,
    scoreD: existing.score_d,
    scoreR: existing.score_r,
    scoreE: existing.score_e,
    scoreG: existing.score_g,
    bottleneck: existing.bottleneck,
  }
}

export async function POST(req: Request) {
  // Anti-abuso leve - ver lib/rate-limit.ts para o porque do limite ser
  // alto (plateia inteira pode compartilhar 1 IP no wi-fi do evento).
  const ip = getClientIp(req)
  const rateLimit = checkRateLimit(ip)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Muitos envios em pouco tempo. Aguarde um momento e tente de novo.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds ?? 60) } },
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'JSON invalido.' }, { status: 400 })
  }

  const parsed = submitSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Dados invalidos.', issues: parsed.error.flatten() },
      { status: 400 },
    )
  }

  const input = parsed.data
  const scores = computeScores(input.answers)

  let supabase
  try {
    supabase = getSupabaseAdminClient()
  } catch (err) {
    console.error('[api/submit] Supabase nao configurado:', err)
    return NextResponse.json({ error: 'Servico indisponivel no momento.' }, { status: 503 })
  }

  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('id, is_open')
    .eq('slug', input.sessionSlug)
    .maybeSingle()

  if (sessionError) {
    console.error('[api/submit] Erro ao buscar sessao:', sessionError)
    return NextResponse.json({ error: 'Erro ao buscar sessao.' }, { status: 500 })
  }
  if (!session) {
    return NextResponse.json({ error: 'Sessao nao encontrada.' }, { status: 404 })
  }
  if (!session.is_open) {
    return NextResponse.json({ error: 'Esta sessao esta fechada.' }, { status: 409 })
  }

  // Idempotencia + fluxo parcial: se ja existe uma linha com este client_id -
  //  - completed=true: retry apos sucesso (ex.: rede caiu depois do OK
  //    chegar ao banco mas antes do cliente ver a resposta) - devolve o
  //    registro existente, sem reenviar e-mail nem recriar lead.
  //  - completed=false: e a linha parcial gravada por /api/partial ao fim
  //    das 10 perguntas likert - completamos ela (UPDATE) em vez de inserir
  //    outra. Ver supabase/migrations/0003_form_flow_contact_last.sql.
  let existing: ExistingResponse | null = null
  if (input.clientId) {
    existing = await findResponseByClientId(supabase, input.clientId)
    if (existing?.completed) {
      return NextResponse.json({ ...toResultPayload(existing), deduped: true })
    }
  }

  let responseId: string
  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from('responses')
      .update({
        answers: input.answers,
        open_answer: input.openAnswer,
        score_overall: scores.scoreOverall,
        score_d: scores.scoreD,
        score_r: scores.scoreR,
        score_e: scores.scoreE,
        score_g: scores.scoreG,
        bottleneck: scores.bottleneck,
        completed: true,
      })
      .eq('id', existing.id)
      .select('id')
      .single()

    if (updateError || !updated) {
      console.error('[api/submit] Erro ao completar resposta parcial:', updateError)
      return NextResponse.json({ error: 'Erro ao gravar resposta.' }, { status: 500 })
    }
    responseId = updated.id
  } else {
    const { data: inserted, error: insertError } = await supabase
      .from('responses')
      .insert({
        session_id: session.id,
        answers: input.answers,
        open_answer: input.openAnswer,
        score_overall: scores.scoreOverall,
        score_d: scores.scoreD,
        score_r: scores.scoreR,
        score_e: scores.scoreE,
        score_g: scores.scoreG,
        bottleneck: scores.bottleneck,
        client_id: input.clientId ?? null,
        completed: true,
      })
      .select('id')
      .single()

    if (insertError || !inserted) {
      // 23505 = unique_violation no Postgres. Se foi o client_id que colidiu,
      // e porque duas tentativas do mesmo envio correram quase juntas (corrida
      // de retry) - a outra ja gravou, entao devolvemos o registro dela em vez
      // de erro. Qualquer outra causa de erro segue como falha real.
      if (insertError?.code === '23505' && input.clientId) {
        const raceExisting = await findResponseByClientId(supabase, input.clientId)
        if (raceExisting) {
          return NextResponse.json({ ...toResultPayload(raceExisting), deduped: true })
        }
      }
      console.error('[api/submit] Erro ao gravar resposta:', insertError)
      return NextResponse.json({ error: 'Erro ao gravar resposta.' }, { status: 500 })
    }
    responseId = inserted.id
  }

  const { error: leadError } = await supabase.from('leads').insert({
    response_id: responseId,
    email: input.email,
    whatsapp: input.whatsapp,
    consent: input.consent,
  })

  if (leadError) {
    // A resposta ja foi gravada (o essencial para o telao); logamos o
    // erro do lead mas nao derrubamos a submissao do usuario.
    console.error('[api/submit] Erro ao gravar lead:', leadError)
  }

  // Envio de e-mail: nao bloqueante para a resposta HTTP. Se falhar,
  // email_sent fica false e o admin pode reenviar depois.
  let emailSent = false
  try {
    emailSent = await sendResultEmail(input.email, {
      resultId: responseId,
      scoreOverall: scores.scoreOverall,
      scoreD: scores.scoreD,
      scoreR: scores.scoreR,
      scoreE: scores.scoreE,
      scoreG: scores.scoreG,
      bottleneck: scores.bottleneck,
    })
  } catch (err) {
    console.error('[api/submit] Excecao ao enviar e-mail:', err)
  }

  if (emailSent) {
    const { error: updateError } = await supabase
      .from('responses')
      .update({ email_sent: true })
      .eq('id', responseId)
    if (updateError) console.error('[api/submit] Erro ao marcar email_sent:', updateError)
  }

  return NextResponse.json({ id: responseId, emailSent, ...scores })
}
