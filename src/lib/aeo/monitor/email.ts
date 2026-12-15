import { replyToField } from '../reply-to'
import 'server-only'
import { Resend } from 'resend'
import { sendPremiumReportEmail } from '../premium/email'
import { getBrand } from '../brand'
import { REPORT_CC, reportPdfUrl, reportUrl, siteBase } from '../premium/config'
import { pdfFilename } from '../premium/pdf'
import { getOrCreatePdf } from '../premium/pdf-cache'
import { renderReport } from '../premium/report-html'
import { getStore } from '../premium/store'
import type { JobRow } from '../premium/types'
import { compareRounds } from './compare'
import { evolutionUrl, portalUrl } from './config'
import { alertTitle, dateLabel, monthLabel, renderMonitorPreface, renderMonitorText } from './email-html'
import { getMonitorStore } from './store'

let client: Resend | null = null
function getClient(): Resend {
  if (client) return client
  const key = (process.env.RESEND_API_KEY || '').trim()
  if (!key) throw new Error('RESEND_API_KEY nao configurada.')
  client = new Resend(key)
  return client
}
const from = () => (process.env.RESEND_FROM || '').trim() || getBrand().from

export function isMonitorJob(job: Pick<JobRow, 'payment_ref'>): boolean {
  return (job.payment_ref as { provider?: string } | null)?.provider === 'monitor'
}

/** Contexto da rodada: assinatura, rodada anterior concluida e a comparacao. Exposto para teste. */
export async function buildRoundContext(job: JobRow) {
  const subId = (job.payment_ref as { subscription_id?: string } | null)?.subscription_id
  const sub = subId ? await getMonitorStore().getById(subId) : null
  if (!sub || !job.report) return null
  const rounds = await getStore().listRounds(sub.id)
  const prev = [...rounds].reverse().find((r) => r.jobId !== job.id && r.status === 'done' && r.report && r.createdAt < job.created_at) ?? null
  const comparison = compareRounds(prev?.report ?? null, job.report)
  return { sub, prev, comparison }
}

/** E-mail mensal do Monitor: alerta (se um concorrente passou), evolucao e o relatorio completo do mes. */
export async function sendMonitorReportEmail(job: JobRow): Promise<{ ok: boolean; id?: string; error?: string; pdf?: boolean; alert?: boolean }> {
  if (!job.report) return { ok: false, error: 'job sem relatorio' }
  const ctx = await buildRoundContext(job)
  if (!ctx) {
    // Sem a assinatura nao ha como comparar: o cliente recebe o relatorio normal em vez de ficar sem nada.
    console.error(`[aeo-monitor] assinatura nao encontrada para o job ${job.id}; enviando o relatorio sem evolucao.`)
    return sendPremiumReportEmail(job)
  }
  const { sub, prev, comparison } = ctx
  const base = siteBase()
  const url = reportUrl(job.report_token)
  const pdfUrl = reportPdfUrl(job.report_token)
  const evoUrl = evolutionUrl(base, sub.token)
  const manageUrl = portalUrl(base, sub.token)
  const prevDate = prev?.report ? dateLabel(prev.report.generatedAt) : null
  const pref = { name: sub.name, company: sub.company, comparison, prevDate, evolutionUrl: evoUrl, manageUrl }

  let pdf: Buffer | null = null
  try {
    pdf = await getOrCreatePdf(job)
  } catch (err) {
    console.error('[aeo-monitor] PDF para anexo falhou, enviando so com link:', err)
  }
  const first = comparison.overtakes[0]
  const subject = first
    ? `Alerta: ${alertTitle(sub.company, first)}`
    : `Monitor AEO e GEO: seu relatório de ${monthLabel(job.report.generatedAt)}`
  try {
    const { data, error } = await getClient().emails.send({
      from: from(),
      to: job.email,
      cc: job.email.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject,
      html: renderReport(job.report, {
        variant: 'email', name: sub.name, reportUrl: url, pdfUrl,
        heading: 'Monitor AEO e GEO: relatório do mês',
        preface: renderMonitorPreface(pref),
      }),
      text: renderMonitorText({ ...pref, reportUrl: url, pdfUrl }),
      ...(pdf ? { attachments: [{ filename: pdfFilename(job.report.host), content: pdf }] } : {}),
      ...replyToField(),
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true, id: data?.id, pdf: !!pdf, alert: comparison.overtakes.length > 0 }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'erro' }
  }
}
