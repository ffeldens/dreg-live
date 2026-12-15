import { replyToField } from '../reply-to'
import 'server-only'
import { Resend } from 'resend'
import { REPORT_CC, reportPdfUrl, reportUrl } from './config'
import { getBrand } from '../brand'
import { pdfFilename } from './pdf'
import { getOrCreatePdf } from './pdf-cache'
import { renderReport, renderReportText } from './report-html'
import type { JobRow } from './types'

let client: Resend | null = null
function getClient(): Resend {
  if (client) return client
  const key = (process.env.RESEND_API_KEY || '').trim()
  if (!key) throw new Error('RESEND_API_KEY nao configurada.')
  client = new Resend(key)
  return client
}
const from = () => (process.env.RESEND_FROM || '').trim() || getBrand().from

export async function sendPremiumReportEmail(job: JobRow): Promise<{ ok: boolean; id?: string; error?: string; pdf?: boolean }> {
  if (!job.report) return { ok: false, error: 'job sem relatorio' }
  const url = reportUrl(job.report_token)
  const pdfUrl = reportPdfUrl(job.report_token)
  // PDF anexado e "melhor esforco": se o Chromium falhar, o e-mail sai igual, com o link do PDF.
  let pdf: Buffer | null = null
  try {
    pdf = await getOrCreatePdf(job)
  } catch (err) {
    console.error('[aeo-premium] PDF para anexo falhou, enviando so com link:', err)
  }
  try {
    const { data, error } = await getClient().emails.send({
      from: from(),
      to: job.email,
      cc: job.email.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject: `Seu Relatório Premium AEO e GEO: ${job.report.host}`,
      html: renderReport(job.report, { variant: 'email', name: job.name, reportUrl: url, pdfUrl }),
      text: renderReportText(job.report, job.name, url, pdfUrl),
      ...(pdf ? { attachments: [{ filename: pdfFilename(job.report.host), content: pdf }] } : {}),
      ...replyToField(),
    })
    if (error) return { ok: false, error: error.message }
    return { ok: true, id: data?.id, pdf: !!pdf }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'erro' }
  }
}

/** Aviso ao cliente quando o job falha de vez depois do pagamento (o Felipe recebe o alerta interno a parte). */
export async function sendCustomerFailureEmail(job: JobRow): Promise<void> {
  try {
    const first = (job.name || '').split(' ')[0] || ''
    await getClient().emails.send({
      from: from(),
      to: job.email,
      cc: job.email.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject: `Seu Relatório Premium AEO e GEO: tivemos um problema técnico`,
      text: [
        `Olá${first ? `, ${first}` : ''}!`,
        '',
        `Recebemos o seu pagamento, mas tivemos um problema técnico ao gerar o relatório de ${job.company}. Nossa equipe já foi avisada e está resolvendo: o relatório chegará neste e-mail em breve.`,
        '',
        `Se preferir, responda este e-mail ou escreva para ${getBrand().email}.`,
        '',
        `${getBrand().name} · ${getBrand().siteUrl}`,
      ].join('\n'),
      ...replyToField(),
    })
  } catch (err) {
    console.error('[aeo-premium] e-mail de falha ao cliente falhou:', err)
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
      ...replyToField(),
    })
  } catch (err) {
    console.error('[aeo-premium] alerta interno falhou:', err)
  }
}
