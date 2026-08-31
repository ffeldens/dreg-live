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
import { IdentificationStep, type IdentificationValues } from './IdentificationStep'
import { LikertStep } from './LikertStep'
import { OpenStep, type SubmitStatus } from './OpenStep'
import { ClosedNotice } from './ClosedNotice'
import { DuplicateWarning } from './DuplicateWarning'

type Phase =
  | 'loading'
  | 'no-session'
  | 'closed'
  | 'duplicate-check'
  | 'identification'
  | 'likert'
  | 'open'
  | 'submit-error'

const EMPTY_IDENTIFICATION: IdentificationValues = {
  name: '',
  email: '',
  whatsapp: '',
  company: '',
  role: '',
  consent: false,
}

export function FormFlow() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('loading')
  const [session, setSession] = useState<DregSession | null>(null)
  const [identification, setIdentification] = useState<IdentificationValues>(EMPTY_IDENTIFICATION)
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
          setIdentification({
            name: saved.name,
            email: saved.email,
            whatsapp: saved.whatsapp,
            company: saved.company,
            role: saved.role,
            consent: saved.consent,
          })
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

        setPhase('identification')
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

  function handleIdentificationSubmit(values: IdentificationValues) {
    setIdentification(values)
    setPhase('likert')
    if (session) {
      saveFormState({
        sessionSlug: session.slug,
        name: values.name,
        email: values.email,
        whatsapp: values.whatsapp,
        company: values.company,
        role: values.role,
        consent: values.consent,
        answers,
        openAnswer,
        step: 'likert',
        likertIndex: 0,
      })
    }
    setLikertIndex(0)
  }

  function handleLikertAnswer(value: number) {
    const question = QUESTIONS[likertIndex]!
    const nextAnswers = { ...answers, [question.id]: value }
    setAnswers(nextAnswers)

    const isLast = likertIndex === QUESTIONS.length - 1
    const nextIndex = isLast ? likertIndex : likertIndex + 1
    const nextPhase: Phase = isLast ? 'open' : 'likert'

    setLikertIndex(nextIndex)
    setPhase(nextPhase)

    if (session) {
      saveFormState({
        sessionSlug: session.slug,
        name: identification.name,
        email: identification.email,
        whatsapp: identification.whatsapp,
        company: identification.company,
        role: identification.role,
        consent: identification.consent,
        answers: nextAnswers,
        openAnswer,
        step: nextPhase === 'open' ? 'open' : 'likert',
        likertIndex: nextIndex,
      })
    }
  }

  function handleLikertBack() {
    if (likertIndex === 0) {
      setPhase('identification')
      return
    }
    setLikertIndex((i) => i - 1)
  }

  function handleOpenBack() {
    // Volta pra editar respostas: o payload vai mudar, entao descarta o
    // client_id da tentativa anterior - o proximo envio precisa de um id novo.
    setClientId(null)
    setSubmitStatus('idle')
    setSubmitError(null)
    setLikertIndex(QUESTIONS.length - 1)
    setPhase('likert')
  }

  async function handleOpenSubmit(value: string) {
    if (!session) return
    setOpenAnswer(value)
    setSubmitStatus('sending')
    setSubmitAttempt(0)
    setSubmitError(null)

    // Reaproveita o client_id de uma tentativa anterior (retry manual apos
    // falha, ou retomada apos reload) - so gera um novo na primeira vez
    // deste ciclo de envio. Isso e o que torna o retry idempotente.
    const effectiveClientId = clientId ?? crypto.randomUUID()
    if (!clientId) setClientId(effectiveClientId)

    const payload = {
      sessionSlug: session.slug,
      name: identification.name,
      email: identification.email,
      whatsapp: identification.whatsapp,
      company: identification.company,
      role: identification.role,
      consent: identification.consent,
      answers,
      openAnswer: value,
      clientId: effectiveClientId,
    }

    // Persiste antes de enviar: se a pagina fechar/recarregar no meio do
    // retry, a proxima visita retoma com o mesmo client_id (sem duplicar).
    saveFormState({
      sessionSlug: session.slug,
      name: identification.name,
      email: identification.email,
      whatsapp: identification.whatsapp,
      company: identification.company,
      role: identification.role,
      consent: identification.consent,
      answers,
      openAnswer: value,
      step: 'open',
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
        onContinue={() => setPhase('identification')}
        onDismiss={() => setPhase('identification')}
      />
    )
  }

  if (phase === 'identification') {
    return (
      <IdentificationStep initial={identification} onSubmit={handleIdentificationSubmit} />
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

  return (
    <OpenStep
      initial={openAnswer}
      status={submitStatus}
      attempt={submitAttempt}
      errorMessage={submitError}
      onSubmit={handleOpenSubmit}
      onBack={handleOpenBack}
    />
  )
}
