import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { partialSchema } from '@/lib/validation'
import { computeScores } from '@/lib/scoring'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'

/**
 * Grava (ou atualiza) uma linha ANONIMA parcial em `responses` assim que
 * as 10 perguntas Likert sao concluidas - antes da pessoa chegar na etapa
 * de contato. Objetivo: nao perder o questionario se ela abandonar antes
 * do fim (fluxo invertido: 10 Likert -> aberta -> contato). Upsert por
 * client_id (indice unico ja existe - ver supabase/schema.sql).
 *
 * `completed` continua false aqui - so /api/submit marca completed=true,
 * cria o lead e dispara o e-mail. Nenhuma escrita nesta rota toca `leads`.
 * Chamada em segundo plano pelo cliente (FormFlow), sem bloquear a
 * navegacao - ver src/lib/submit-with-retry.ts (mesma infra de retry do
 * envio final, so que apontada pra cá).
 */
async function findByClientId(supabase: SupabaseClient, clientId: string) {
  const { data } = await supabase
    .from('responses')
    .select('id, completed')
    .eq('client_id', clientId)
    .maybeSingle()
  return (data as { id: string; completed: boolean }) ?? null
}

export async function POST(req: Request) {
  const ip = getClientIp(req)
  const rateLimit = checkRateLimit(ip)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Muitos envios em pouco tempo.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSeconds ?? 60) } },
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'JSON invalido.' }, { status: 400 })
  }

  const parsed = partialSchema.safeParse(body)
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
    console.error('[api/partial] Supabase nao configurado:', err)
    return NextResponse.json({ error: 'Servico indisponivel no momento.' }, { status: 503 })
  }

  const { data: session, error: sessionError } = await supabase
    .from('sessions')
    .select('id, is_open')
    .eq('slug', input.sessionSlug)
    .maybeSingle()

  if (sessionError) {
    console.error('[api/partial] Erro ao buscar sessao:', sessionError)
    return NextResponse.json({ error: 'Erro ao buscar sessao.' }, { status: 500 })
  }
  if (!session || !session.is_open) {
    // Roda em segundo plano, sem UI de erro visivel - so evita gravar
    // lixo se a sessao ja fechou no meio do preenchimento.
    return NextResponse.json({ error: 'Sessao indisponivel.' }, { status: 404 })
  }

  const existing = await findByClientId(supabase, input.clientId)

  // Ja completou (ex.: chamada parcial atrasada pela rede chegando depois
  // do envio final) - nao regride completed nem sobrescreve os dados finais.
  if (existing?.completed) {
    return NextResponse.json({ id: existing.id, completed: true })
  }

  const baseFields = {
    answers: input.answers,
    score_overall: scores.scoreOverall,
    score_d: scores.scoreD,
    score_r: scores.scoreR,
    score_e: scores.scoreE,
    score_g: scores.scoreG,
    bottleneck: scores.bottleneck,
  }

  if (existing) {
    const updateFields: Record<string, unknown> = { ...baseFields }
    if (input.openAnswer !== undefined) updateFields.open_answer = input.openAnswer

    const { error: updateError } = await supabase
      .from('responses')
      .update(updateFields)
      .eq('id', existing.id)

    if (updateError) {
      console.error('[api/partial] Erro ao atualizar resposta parcial:', updateError)
      return NextResponse.json({ error: 'Erro ao gravar resposta.' }, { status: 500 })
    }
    return NextResponse.json({ id: existing.id, completed: false })
  }

  const { data: inserted, error: insertError } = await supabase
    .from('responses')
    .insert({
      session_id: session.id,
      ...baseFields,
      open_answer: input.openAnswer ?? '',
      client_id: input.clientId,
      completed: false,
    })
    .select('id')
    .single()

  if (insertError || !inserted) {
    // 23505 = corrida entre duas gravacoes quase simultaneas do mesmo
    // client_id (ex.: reload disparou outro envio) - a outra ja gravou.
    if (insertError?.code === '23505') {
      const race = await findByClientId(supabase, input.clientId)
      if (race) return NextResponse.json({ id: race.id, completed: race.completed })
    }
    console.error('[api/partial] Erro ao gravar resposta parcial:', insertError)
    return NextResponse.json({ error: 'Erro ao gravar resposta.' }, { status: 500 })
  }

  return NextResponse.json({ id: inserted.id, completed: false })
}
