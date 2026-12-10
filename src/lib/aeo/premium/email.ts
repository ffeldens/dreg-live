import 'server-only'
import { Resend } from 'resend'
import { REPORT_CC, reportUrl } from './config'
import { renderReport, renderReportText } from './report-html'
import type { JobRow } from './types'

let client: Resend | null = null
function getClient(): Resend {
  if (client) return client
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY nao configurada.')
  client = new Resend(key)
  return client
}
const from = () => process.env.RESEND_FROM || 'Sales Club <diagnostico@mudacao.com.br>'

export async function sendPremiumReportEmail(job: JobRow): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!job.report) return { ok: false, error: 'job sem relatorio' }
  const url = reportUrl(job.report_token)
  try {
    const { data, error } = await getClient().emails.send({
      from: from(),
      to: job.email,
      cc: job.email.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject: `Seu Relatório Premium AEO e GEO: ${job.report.host}`,
      html: renderReport(job.report, {
        variant: 'email',
        name: job.name,
        reportUrl: url,
        upsellUrl: 'https://salesclub.com.br/servicos/diagnostico-comercial',
      }),
      text: renderReportText(job.report, job.name, url),
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true, id: data?.id }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'erro' }
  }
}

/** Alerta interno (so para o Felipe): falha de job, estouro de teto, pagamento sem job etc. */
export async function sendInternalAlert(subject: string, lines: string[]): Promise<void> {
  try {
    await getClient().emails.send({
      from: from(),
      to: REPORT_CC,
      subject: `[AEO Premium] ${subject}`,
      text: lines.join('\n'),
    })
  } catch (err) {
    console.error('[aeo-premium] alerta interno falhou:', err)
  }
}
