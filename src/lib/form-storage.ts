'use client'

/** Persistencia leve do formulario (sobrevive a refresh/queda de conexao). */

export interface FormState {
  sessionSlug: string
  email: string
  whatsapp: string
  consent: boolean
  answers: Record<string, number>
  openAnswer: string
  step: 'likert' | 'open' | 'contact'
  likertIndex: number
  /** uuid gerado no cliente ao concluir a 10a pergunta (ver /api/partial) -
   * reenviado em toda gravacao parcial e no envio final para o servidor
   * completar a mesma linha em vez de duplicar (ver /api/submit). */
  clientId?: string
}

const SESSION_KEY = 'dreg_form_v1'

export function loadFormState(): FormState | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    return JSON.parse(raw) as FormState
  } catch {
    return null
  }
}

export function saveFormState(state: FormState): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(state))
  } catch {
    // sessionStorage indisponivel (modo privado etc.) - segue sem persistir.
  }
}

export function clearFormState(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* noop */
  }
}

function respondedKey(sessionSlug: string): string {
  return `dreg_responded_${sessionSlug}`
}

export function hasRespondedBefore(sessionSlug: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(respondedKey(sessionSlug)) === 'true'
  } catch {
    return false
  }
}

export function markResponded(sessionSlug: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(respondedKey(sessionSlug), 'true')
  } catch {
    /* noop */
  }
}
