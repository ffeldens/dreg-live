import { getBrand, pal } from '@/lib/aeo/brand'
import { reportExpired, reportPdfUrl } from '@/lib/aeo/premium/config'
import { renderReport } from '@/lib/aeo/premium/report-html'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
}

const page = (title: string, body: string, status = 200, refresh = false) =>
  new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">${refresh ? '<meta http-equiv="refresh" content="45">' : ''}<title>${title}</title></head><body style="margin:0;background:${pal.ink};color:${pal.paper};font-family:Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px;"><div><h1 style="font-size:20px;">${title}</h1><p style="color:${pal.dim};font-size:14px;">${body}</p></div></body></html>`,
    { status, headers: HEADERS },
  )

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  if (!/^[a-f0-9]{48}$/.test(token)) return page('Relatório não encontrado', 'Confira o link do e-mail.', 404)
  const job = await getStore().getByToken(token)
  if (!job) return page('Relatório não encontrado', 'Confira o link do e-mail.', 404)
  if (reportExpired(job)) return page('Link expirado', `Este relatório não está mais disponível por este link. Peça um novo ao ${getBrand().name}.`, 410)
  if (job.status !== 'done' || !job.report) {
    if (job.status === 'failed') return page('Relatório indisponível', 'Houve um problema na geração. Nossa equipe já foi avisada e entrará em contato.', 200)
    return page('Seu relatório está sendo gerado', 'Isso leva alguns minutos. Esta página atualiza sozinha.', 200, job.status !== 'pending_payment')
  }
  return new Response(renderReport(job.report, { variant: 'page', pdfUrl: reportPdfUrl(token) }), { headers: HEADERS })
}
