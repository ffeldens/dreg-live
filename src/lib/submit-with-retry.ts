'use client'

/**
 * Envio de /api/submit com retry automatico (backoff 2s/5s/10s) para o
 * caso de wi-fi ruim de evento (PRD secao 10). O client_id do payload
 * garante que um reenvio nao duplique a resposta no banco - ver
 * /api/submit e supabase/schema.sql (responses.client_id).
 */

export const RETRY_DELAYS_MS = [0, 2000, 5000, 10000]

const ATTEMPT_TIMEOUT_MS = 10000

export interface SubmitResult {
  id: string
  emailSent: boolean
  scoreOverall: number
  scoreD: number
  scoreR: number
  scoreE: number
  scoreG: number
  bottleneck: string
  deduped?: boolean
}

type AttemptOutcome =
  | { ok: true; data: SubmitResult }
  | { ok: false; error: string; retryable: boolean }

/** 5xx, falha de rede/timeout e 429 (rate limit) sao tentados de novo - o
 * backoff de 2s/5s/10s da tempo da janela de limite liberar sozinha.
 * Outros 4xx (erro real de validacao/negocio) nao tentam de novo. */
export function isRetryableStatus(status: number): boolean {
  return status >= 500 || status === 0 || status === 429
}

async function attemptOnce(payload: unknown, url: string): Promise<AttemptOutcome> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const data = await res.json().catch(() => null)

    if (res.ok && data) {
      return { ok: true, data: data as SubmitResult }
    }
    return {
      ok: false,
      error: data?.error || 'Nao foi possivel enviar.',
      retryable: isRetryableStatus(res.status),
    }
  } catch {
    // fetch rejeitou: rede caiu, DNS falhou, ou o AbortController estourou
    // o timeout - todos os casos valem retry.
    return { ok: false, error: 'Falha de conexao.', retryable: true }
  } finally {
    clearTimeout(timer)
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface SubmitWithRetryOptions {
  payload: unknown
  /** endpoint de destino - default '/api/submit'. Usado tambem por
   * FormFlow para gravar o questionario parcial em /api/partial. */
  url?: string
  /** chamado antes de cada tentativa (inclusive a primeira), com o indice (0-based). */
  onAttempt?: (attemptIndex: number) => void
  /** permite abortar o loop de retry (ex.: componente desmontou). */
  isCancelled?: () => boolean
}

export type SubmitWithRetryResult =
  | { status: 'success'; data: SubmitResult }
  | { status: 'failed'; error: string }
  | { status: 'cancelled' }

/** Tenta enviar com backoff. Para imediatamente em erro nao-retryable
 * (validacao) ou quando esgota as tentativas de RETRY_DELAYS_MS. */
export async function submitWithRetry({
  payload,
  url = '/api/submit',
  onAttempt,
  isCancelled,
}: SubmitWithRetryOptions): Promise<SubmitWithRetryResult> {
  for (let i = 0; i < RETRY_DELAYS_MS.length; i++) {
    const delay = RETRY_DELAYS_MS[i]!
    if (delay > 0) await sleep(delay)
    if (isCancelled?.()) return { status: 'cancelled' }

    onAttempt?.(i)
    const outcome = await attemptOnce(payload, url)

    if (outcome.ok) return { status: 'success', data: outcome.data }
    if (!outcome.retryable) return { status: 'failed', error: outcome.error }
    // retryable: segue para a proxima tentativa do loop
  }

  return {
    status: 'failed',
    error: 'Não conseguimos enviar sua resposta. Verifique a conexão e tente novamente.',
  }
}
