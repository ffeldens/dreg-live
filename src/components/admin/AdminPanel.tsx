'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatScore } from '@/lib/scoring'

interface SessionRow {
  id: string
  slug: string
  title: string
  is_open: boolean
  is_active: boolean
  audience_type: string | null
  city: string | null
  event_date: string | null
  client_name: string | null
  in_benchmark: boolean
  created_at: string
  respondents: number
  emailPending: number
}

interface ResponseRow {
  id: string
  open_answer: string
  score_overall: number
  bottleneck: string
  hidden: boolean
  email_sent: boolean
  created_at: string
}

export function AdminPanel() {
  const router = useRouter()
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [newSlug, setNewSlug] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newAudienceType, setNewAudienceType] = useState('')
  const [newCity, setNewCity] = useState('')
  const [newEventDate, setNewEventDate] = useState('')
  const [newClientName, setNewClientName] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [compareB, setCompareB] = useState<string>('benchmark')
  const [responses, setResponses] = useState<ResponseRow[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const loadSessions = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/session')
    if (res.ok) {
      const data = await res.json()
      setSessions(data.sessions)
      if (!selectedId && data.sessions.length > 0) {
        const active = data.sessions.find((s: SessionRow) => s.is_active)
        setSelectedId(active?.id ?? data.sessions[0].id)
      }
    }
    setLoading(false)
  }, [selectedId])

  const loadResponses = useCallback(async (sessionId: string) => {
    const res = await fetch(`/api/admin/responses?sessionId=${sessionId}`)
    if (res.ok) {
      const data = await res.json()
      setResponses(data.responses)
    }
  }, [])

  useEffect(() => {
    loadSessions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (selectedId) loadResponses(selectedId)
  }, [selectedId, loadResponses])

  async function runAction(action: string, body: Record<string, unknown> = {}) {
    setBusy(action)
    setMessage(null)
    try {
      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage(data?.error || 'Erro ao executar ação.')
      } else {
        await loadSessions()
      }
    } finally {
      setBusy(null)
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newSlug.trim() || !newTitle.trim()) return
    await runAction('create', {
      slug: newSlug.trim(),
      title: newTitle.trim(),
      audienceType: newAudienceType.trim(),
      city: newCity.trim(),
      eventDate: newEventDate || undefined,
      clientName: newClientName.trim() || undefined,
    })
    setNewSlug('')
    setNewTitle('')
    setNewAudienceType('')
    setNewCity('')
    setNewEventDate('')
    setNewClientName('')
  }

  async function toggleBenchmark(sessionId: string, inBenchmark: boolean) {
    await runAction('set-benchmark', { sessionId, inBenchmark })
  }

  async function handleResend(sessionId: string) {
    setBusy('resend')
    setMessage(null)
    try {
      const res = await fetch('/api/admin/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
      const data = await res.json()
      if (res.ok) {
        setMessage(`Reenvio concluído: ${data.sent} enviados, ${data.failed} falharam.`)
        await loadSessions()
      } else {
        setMessage(data?.error || 'Erro ao reenviar.')
      }
    } finally {
      setBusy(null)
    }
  }

  async function toggleHidden(responseId: string, hidden: boolean) {
    await fetch('/api/admin/hide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responseId, hidden }),
    })
    if (selectedId) await loadResponses(selectedId)
  }

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.refresh()
  }

  const selectedSession = sessions.find((s) => s.id === selectedId) ?? null

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-4xl flex-col gap-8 px-5 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-paper">Admin · Diagnóstico DREG</h1>
        <button onClick={handleLogout} className="text-sm text-mute hover:text-paper">
          Sair
        </button>
      </div>

      {message && (
        <p className="rounded-lg border border-brand/40 bg-brand/10 px-4 py-2 text-sm text-paper">
          {message}
        </p>
      )}

      {/* Criar sessao */}
      <section className="rounded-card border border-ink-line bg-ink-card p-5">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">Nova sessão</h2>
        <form onSubmit={handleCreate} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              className="field-input"
              placeholder="slug (ex.: sales-club-set-2026)"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
            />
            <input
              className="field-input"
              placeholder="Título exibido no telão"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              className="field-input"
              placeholder="Público (ex.: lojistas, sócios) *"
              value={newAudienceType}
              onChange={(e) => setNewAudienceType(e.target.value)}
            />
            <input
              className="field-input"
              placeholder="Cidade *"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="date"
              className="field-input"
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
            />
            <input
              className="field-input"
              placeholder="Cliente/empresa (opcional)"
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
            />
          </div>
          <p className="text-xs text-mute">
            * Público e cidade são obrigatórios (viram os cortes do benchmark) - só ficam
            opcionais em sessões de teste (<code>teste-</code>...).
          </p>
          <button type="submit" className="btn-primary self-start" disabled={busy === 'create'}>
            Criar sessão
          </button>
        </form>
      </section>

      {/* Lista de sessoes */}
      <section className="rounded-card border border-ink-line bg-ink-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-mute">Sessões</h2>
          <a href="/benchmark" className="text-xs font-semibold text-brand-vivid hover:underline">
            Ver benchmark acumulado →
          </a>
        </div>
        {loading ? (
          <p className="text-sm text-mute">Carregando...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-mute">Nenhuma sessão criada ainda.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {sessions.map((s) => {
              const metaParts = [s.audience_type, s.city, s.event_date, s.client_name].filter(
                Boolean,
              )
              return (
                <div
                  key={s.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 transition-colors ${
                    s.id === selectedId
                      ? 'border-brand-vivid bg-brand/10'
                      : 'border-ink-line hover:border-brand/50'
                  }`}
                >
                  <button onClick={() => setSelectedId(s.id)} className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-semibold text-paper">
                      {s.title}{' '}
                      {s.is_active && (
                        <span className="ml-1 rounded bg-brand-vivid px-1.5 py-0.5 text-[0.65rem] font-bold uppercase text-paper-pure">
                          ativa
                        </span>
                      )}
                      {!s.in_benchmark && (
                        <span className="ml-1 rounded bg-ink-line px-1.5 py-0.5 text-[0.65rem] font-bold uppercase text-mute">
                          fora do benchmark
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-mute">
                      {s.slug} · {s.respondents} respostas · {s.emailPending} e-mails pendentes ·{' '}
                      {s.is_open ? 'aberta' : 'fechada'}
                      {metaParts.length > 0 && <> · {metaParts.join(' · ')}</>}
                    </p>
                  </button>
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-mute">
                    <input
                      type="checkbox"
                      checked={s.in_benchmark}
                      onChange={(e) => toggleBenchmark(s.id, e.target.checked)}
                      className="h-3.5 w-3.5 accent-brand-vivid"
                    />
                    no benchmark
                  </label>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {selectedSession && (
        <section className="rounded-card border border-ink-line bg-ink-card p-5">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">
            Ações · {selectedSession.title}
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() => runAction('select', { sessionId: selectedSession.id })}
            >
              Selecionar como ativa
            </button>
            {selectedSession.is_open ? (
              <button
                className="btn-secondary"
                disabled={busy !== null}
                onClick={() => runAction('close', { sessionId: selectedSession.id })}
              >
                Fechar sessão
              </button>
            ) : (
              <button
                className="btn-secondary"
                disabled={busy !== null}
                onClick={() => runAction('open', { sessionId: selectedSession.id })}
              >
                Reabrir sessão
              </button>
            )}
            <a
              href={`/api/export?sessionId=${selectedSession.id}`}
              className="btn-secondary"
              target="_blank"
            >
              Exportar CSV
            </a>
            <button
              className="btn-secondary"
              disabled={busy !== null || selectedSession.emailPending === 0}
              onClick={() => handleResend(selectedSession.id)}
            >
              Reenviar e-mails pendentes ({selectedSession.emailPending})
            </button>
            <button
              className="btn-secondary"
              disabled={busy !== null}
              onClick={() => {
                if (confirm('Apagar todas as sessões de teste (slug começando com "teste-")?')) {
                  runAction('clear-test')
                }
              }}
            >
              Limpar sessões de teste
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-line pt-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-mute">
              Comparar com
            </span>
            <select
              className="field-input w-auto"
              value={compareB}
              onChange={(e) => setCompareB(e.target.value)}
            >
              <option value="benchmark">Benchmark acumulado</option>
              {sessions
                .filter((s) => s.id !== selectedSession.id)
                .map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.title} ({s.slug})
                  </option>
                ))}
            </select>
            <a
              href={`/comparar?a=${encodeURIComponent(selectedSession.slug)}&b=${encodeURIComponent(compareB)}`}
              target="_blank"
              className="btn-secondary"
            >
              Abrir comparativo →
            </a>
          </div>
        </section>
      )}

      {selectedSession && (
        <section className="rounded-card border border-ink-line bg-ink-card p-5">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-mute">
            Respostas ({responses.length})
          </h2>
          <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto">
            {responses.map((r) => (
              <div
                key={r.id}
                className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                  r.hidden ? 'border-ink-line opacity-50' : 'border-ink-line'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-paper/90">{r.open_answer}</p>
                  <p className="mt-0.5 text-xs text-mute">
                    nota {formatScore(r.score_overall)} · gargalo {r.bottleneck} ·{' '}
                    {r.email_sent ? 'e-mail enviado' : 'e-mail pendente'}
                  </p>
                </div>
                <button
                  className="shrink-0 text-xs font-semibold text-brand-vivid hover:underline"
                  onClick={() => toggleHidden(r.id, !r.hidden)}
                >
                  {r.hidden ? 'Reexibir' : 'Ocultar'}
                </button>
              </div>
            ))}
            {responses.length === 0 && (
              <p className="text-sm text-mute">Nenhuma resposta ainda.</p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
