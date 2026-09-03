'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSupabaseBrowserClient } from '@/lib/supabase/client'
import { getActiveSession, type DregSession } from '@/lib/session'
import { QUESTIONS } from '@/lib/questions'
import {
  clearFormState,
  hasRespondedBefore,
  loadFormState,
  markResponded,
  saveFormState,
} from '@/lib/form-storage'
import { submitWithRetry } from '@/lib/submit-with-retry'
import { LikertStep } from './LikertStep'
import { OpenStep } from './OpenStep'
import { ContactStep, type ContactValues, type SubmitStatus } from './ContactStep'
import { ClosedNotice } from './ClosedNotice'
import { DuplicateWarning } from './DuplicateWarning'

// Fluxo invertido: 10 Likert -> aberta -> contato (whatsapp/email/LGPD) ->
// resultado. Nao ha mais etapa de identificacao no inicio (ver
// supabase/migrations/0003_form_flow_contact_last.sql).
type Phase = 'loading' | 'no-session' | 'closed' | 'duplicate-check' | 'likert' | 'open' | 'contact'

const EMPTY_CONTACT: ContactValues = {
  whatsapp: '',
  email: '',
  consent: false,
}

/** Grava (ou atualiza) o questionario parcial em segundo plano assim que
 * as 10 perguntas terminam, e novamente quando a aberta e respondida -
 * best-effort, com o mesmo retry/backoff do envio final, mas sem travar a
 * navegacao do respondente. Se falhar mesmo apos o retry, /api/submit no
 * final ainda grava tudo do zero (fallback de insert quando nao ha linha
 * parcial) - ver /api/partial. */
function savePartial(
  sessionSlug: string,
  clientId: string,
  answers: Record<string, number>,
  openAnswer?: string,
) {
  const payload: Record<string, unknown> = { sessionSlug, clientId, answers }
  if (openAnswer !== undefined) payload.openAnswer = openAnswer
  void submitWithRetry({ payload, url: '/api/partial' })
}

export function FormFlow() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('loading')
  const [session, setSession] = useState<DregSession | null>(null)
  const [contact, setContact] = useState<ContactValues>(EMPTY_CONTACT)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [likertIndex, setLikertIndex] = useState(0)
  const [openAnswer, setOpenAnswer] = useState('')
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>('idle')
  const [submitAttempt, setSubmitAttempt] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [clientId, setClientId] = useState<string | null>(null)
  const restoredRef = useRef(false)
  const unmountedRef = useRef(false)

  useEffect(() => {
    return () => {
      unmountedRef.current = true
    }
  }, [])

  // Carrega a sessao ativa e restaura estado salvo (sessionStorage).
  useEffect(() => {
    let cancelled = false

    async function init() {
      try {
        const supabase = getSupabaseBrowserClient()
        const activeSession = await getActiveSession(supabase)
        if (cancelled) return

        if (!activeSession) {
          setPhase('no-session')
          return
        }
        setSession(activeSession)

        if (!activeSession.is_open) {
          setPhase('closed')
          return
        }

        const saved = loadFormState()
        if (saved && saved.sessionSlug === activeSession.slug && !restoredRef.current) {
          restoredRef.current = true
          setContact({ whatsapp: saved.whatsapp, email: saved.email, consent: saved.consent })
          setAnswers(saved.answers)
          setOpenAnswer(saved.openAnswer)
          setLikertIndex(saved.likertIndex)
          setPhase(saved.step)
          if (saved.clientId) setClientId(saved.clientId)
          return
        }

        if (hasRespondedBefore(activeSession.slug)) {
          setPhase('duplicate-check')
          return
        }

        setPhase('likert')
      } catch (err) {
        console.error('[FormFlow] erro ao carregar sessao:', err)
        setPhase('no-session')
      }
    }

    init()
    return () => {
      cancelled = true
    }
  }, [])

  function handleLikertAnswer(value: number) {
    const question = QUESTIONS[likertIndex]!
    const nextAnswers = { ...answers, [question.id]: value }
    setAnswers(nextAnswers)

    const isLast = likertIndex === QUESTIONS.length - 1
    const nextIndex = isLast ? likertIndex : likertIndex + 1
    const nextPhase: Phase = isLast ? 'open' : 'likert'

    setLikertIndex(nextIndex)
    setPhase(nextPhase)

    if (!session) return

    // Ao concluir a 10a pergunta, gera (ou reaproveita, se a pessoa voltou
    // e mudou uma resposta) o client_id e grava o questionario parcial em
    // segundo plano - ver savePartial acima e /api/partial.
    const effectiveClientId = isLast ? clientId ?? crypto.randomUUID() : clientId
    if (isLast && !clientId) setClientId(effectiveClientId)

    saveFormState({
      sessionSlug: session.slug,
      whatsapp: contact.whatsapp,
      email: contact.email,
      consent: contact.consent,
      answers: nextAnswers,
      openAnswer,
      step: nextPhase,
      likertIndex: nextIndex,
      clientId: effectiveClientId ?? undefined,
    })

    if (isLast && effectiveClientId) {
      savePartial(session.slug, effectiveClientId, nextAnswers)
    }
  }

  function handleLikertBack() {
    if (likertIndex === 0) return
    setLikertIndex((i) => i - 1)
  }

  function handleOpenContinue(value: string) {
    setOpenAnswer(value)
    setPhase('contact')

    if (!session) return

    saveFormState({
      sessionSlug: session.slug,
      whatsapp: contact.whatsapp,
      email: contact.email,
      consent: contact.consent,
      answers,
      openAnswer: value,
      step: 'contact',
      likertIndex,
      clientId: clientId ?? undefined,
    })

    // Atualiza a mesma linha parcial com a aberta (upsert por client_id -
    // ver /api/partial). So existe client_id aqui se a gravacao do fim do
    // likert rodou; se nao rodou (ex.: falhou apos o retry), o envio final
    // em /api/submit ainda grava tudo do zero.
    if (clientId) {
      savePartial(session.slug, clientId, answers, value)
    }
  }

  function handleOpenBack() {
    setLikertIndex(QUESTIONS.length - 1)
    setPhase('likert')
  }

  function handleContactBack() {
    setSubmitStatus('idle')
    setSubmitError(null)
    setPhase('open')
  }

  async function handleContactSubmit(values: ContactValues) {
    if (!session) return
    setContact(values)
    setSubmitStatus('sending')
    setSubmitAttempt(0)
    setSubmitError(null)

    // Reaproveita o client_id gerado ao fim do likert (upsert da linha
    // parcial - ver /api/submit) ou gera um novo se por algum motivo ele
    // nunca chegou a existir (ex.: a gravacao parcial falhou o tempo todo).
    const effectiveClientId = clientId ?? crypto.randomUUID()
    if (!clientId) setClientId(effectiveClientId)

    const payload = {
      sessionSlug: session.slug,
      clientId: effectiveClientId,
      whatsapp: values.whatsapp,
      email: values.email,
      consent: values.consent,
      answers,
      openAnswer,
    }

    // Persiste antes de enviar: se a pagina fechar/recarregar no meio do
    // retry, a proxima visita retoma com o mesmo client_id (sem duplicar).
    saveFormState({
      sessionSlug: session.slug,
      whatsapp: values.whatsapp,
      email: values.email,
      consent: values.consent,
      answers,
      openAnswer,
      step: 'contact',
      likertIndex,
      clientId: effectiveClientId,
    })

    const result = await submitWithRetry({
      payload,
      onAttempt: (i) => {
        if (!unmountedRef.current) setSubmitAttempt(i)
      },
      isCancelled: () => unmountedRef.current,
    })

    if (unmountedRef.current) return

    if (result.status === 'success') {
      markResponded(session.slug)
      clearFormState()
      router.push(`/resultado/${result.data.id}`)
      return
    }

    if (result.status === 'cancelled') return

    setSubmitError(result.error)
    setSubmitStatus('failed')
  }

  if (phase === 'loading') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <p className="text-sm text-mute">Carregando...</p>
      </div>
    )
  }

  if (phase === 'no-session') {
    return <ClosedNotice />
  }

  if (phase === 'closed') {
    return <ClosedNotice title={session?.title} />
  }

  if (phase === 'duplicate-check') {
    return (
      <DuplicateWarning
        onContinue={() => setPhase('likert')}
        onDismiss={() => setPhase('likert')}
      />
    )
  }

  if (phase === 'likert') {
    return (
      <LikertStep
        index={likertIndex}
        value={answers[QUESTIONS[likertIndex]!.id]}
        onAnswer={handleLikertAnswer}
        onBack={handleLikertBack}
      />
    )
  }

  if (phase === 'open') {
    return <OpenStep initial={openAnswer} onSubmit={handleOpenContinue} onBack={handleOpenBack} />
  }

  return (
    <ContactStep
      initial={contact}
      status={submitStatus}
      attempt={submitAttempt}
      errorMessage={submitError}
      onSubmit={handleContactSubmit}
      onBack={handleContactBack}
    />
  )
}
