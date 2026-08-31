import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { submitSchema } from '@/lib/validation'
import { computeScores } from '@/lib/scoring'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { sendResultEmail } from '@/lib/email'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

/** Busca uma resposta ja gravada com este client_id (retry idempotente). */
async function findResponseByClientId(supabase: SupabaseClient, clientId: string) {
  const { data } = await supabase
    .from('responses')
    .select('id, score_overall, score_d, score_r, score_e, score_g, bottleneck, email_sent')
    .eq('client_id', clientId)
    .maybeSingle()

  if (!data) return null
  return {
    id: data.id,
    emailSent: data.email_sent,
    scoreOverall: data.score_overall,
    scoreD: data.score_d,
    scoreR: data.score_r,
    scoreE: data.score_e,
    scoreG: data.score_g,
    bottleneck: data.bottleneck,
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

  // Idempotencia: se o cliente ja reenviou este client_id antes (retry apos
  // timeout/queda de rede sem ver a resposta), devolve o registro existente
  // em vez de duplicar. Ver supabase/schema.sql (responses.client_id, index
  // unico) e src/components/form/FormFlow.tsx (retryComBackoff).
  if (input.clientId) {
    const existing = await findResponseByClientId(supabase, input.clientId)
    if (existing) {
      return NextResponse.json({ ...existing, deduped: true })
    }
  }

  const { data: response, error: insertError } = await supabase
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
    })
    .select('id')
    .single()

  if (insertError || !response) {
    // 23505 = unique_violation no Postgres. Se foi o client_id que colidiu,
    // e porque duas tentativas do mesmo envio correram quase juntas (corrida
    // de retry) - a outra ja gravou, entao devolvemos o registro dela em vez
    // de erro. Qualquer outra causa de erro segue como falha real.
    if (insertError?.code === '23505' && input.clientId) {
      const existing = await findResponseByClientId(supabase, input.clientId)
      if (existing) {
        return NextResponse.json({ ...existing, deduped: true })
      }
    }
    console.error('[api/submit] Erro ao gravar resposta:', insertError)
    return NextResponse.json({ error: 'Erro ao gravar resposta.' }, { status: 500 })
  }

  const { error: leadError } = await supabase.from('leads').insert({
    response_id: response.id,
    name: input.name,
    email: input.email,
    whatsapp: input.whatsapp,
    company: input.company,
    role: input.role || null,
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
      resultId: response.id,
      name: input.name,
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
      .eq('id', response.id)
    if (updateError) console.error('[api/submit] Erro ao marcar email_sent:', updateError)
  }

  return NextResponse.json({ id: response.id, emailSent, ...scores })
}
