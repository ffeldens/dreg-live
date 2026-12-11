import 'server-only'
import { sendInternalAlert } from '../premium/email'
import { advanceNextRun, isDue } from './schedule'
import { startMonitorRun } from './run'
import { getMonitorStore } from './store'

const BATCH = 25

export interface CronSummary {
  due: number
  started: { subscriptionId: string; jobId: string }[]
  skipped: number
  failed: number
}

/**
 * Re-medicao mensal: para cada assinatura ativa com next_run_at vencido, avanca next_run_at (trava otimista:
 * duas execucoes simultaneas nao duplicam a rodada), cria o job e dispara. Se criar o job falhar, devolve a data
 * antiga para a proxima passada do cron tentar de novo.
 */
export async function runDueSubscriptions(now = new Date()): Promise<CronSummary> {
  const monitors = getMonitorStore()
  const due = await monitors.listDue(now.toISOString(), BATCH)
  const out: CronSummary = { due: due.length, started: [], skipped: 0, failed: 0 }
  for (const sub of due) {
    if (!isDue(sub, now)) { out.skipped++; continue }
    const prev = sub.next_run_at!
    const next = advanceNextRun(new Date(prev), now).toISOString()
    const claimed = await monitors.claimDue(sub.id, prev, next, now.toISOString())
    if (!claimed) { out.skipped++; continue }
    try {
      const job = await startMonitorRun(claimed, 'monthly')
      await monitors.update(sub.id, { last_job_id: job.id })
      out.started.push({ subscriptionId: sub.id, jobId: job.id })
    } catch (err) {
      out.failed++
      console.error(`[aeo-monitor] re-medicao de ${sub.id} falhou:`, err)
      await monitors.update(sub.id, { next_run_at: prev }).catch(() => {})
      await sendInternalAlert(`Monitor: re-medição falhou (${sub.company})`, [
        `Assinatura ${sub.id} (${sub.email}): ${err instanceof Error ? err.message : err}`,
        'next_run_at foi mantido; o cron tenta de novo na próxima passada.',
      ])
    }
  }
  return out
}
