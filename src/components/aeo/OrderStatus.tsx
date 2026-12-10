'use client'

import { useEffect, useState } from 'react'

interface Status {
  status: 'pending_payment' | 'paid' | 'processing' | 'done' | 'failed'
  progressDone: number
  progressTotal: number
  label: string | null
  reportUrl?: string
}

/** Polling leve (5s) do status do job. O jobId (UUID) e a capability; so status/progresso trafegam. */
export function OrderStatus({ jobId }: { jobId: string }) {
  const [s, setS] = useState<Status | null>(null)

  useEffect(() => {
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    async function tick() {
      try {
        const res = await fetch(`/api/aeo-premium/status?job=${encodeURIComponent(jobId)}`, { cache: 'no-store' })
        if (res.ok) {
          const d = (await res.json()) as Status
          if (!stop) setS(d)
          if (d.status === 'done' || d.status === 'failed') return
        }
      } catch {
        /* segue tentando */
      }
      if (!stop) timer = setTimeout(tick, 5000)
    }
    void tick()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [jobId])

  if (!s) return null
  if (s.status === 'done' && s.reportUrl) {
    return (
      <div className="mb-4">
        <p className="mb-3 text-sm text-paper">Seu relatório está pronto. Também enviamos por e-mail.</p>
        <a className="btn-primary" href={s.reportUrl}>Abrir meu relatório</a>
      </div>
    )
  }
  if (s.status === 'failed') {
    return <p className="mb-4 text-sm text-brand-vivid">Tivemos um problema técnico. Nossa equipe já foi avisada e o relatório chegará ao seu e-mail em breve.</p>
  }
  if (s.status === 'pending_payment') {
    return <p className="mb-4 text-sm text-mute">Aguardando a confirmação do pagamento.</p>
  }
  const pct = s.progressTotal ? Math.min(100, Math.round((s.progressDone / s.progressTotal) * 100)) : 0
  return (
    <div className="mb-4" role="status">
      <p className="mb-2 text-sm text-paper">
        {s.progressTotal ? `Gerando seu relatório: ${s.progressDone} de ${s.progressTotal} consultas às IAs` : 'Gerando seu relatório: preparando as perguntas'}
      </p>
      <div className="mx-auto h-2 w-full max-w-xs overflow-hidden rounded bg-ink-line">
        <div className="h-2 rounded bg-brand-vivid transition-all" style={{ width: `${Math.max(pct, 3)}%` }} />
      </div>
    </div>
  )
}
