import { pdfFilename, renderReportPdf } from '@/lib/aeo/premium/pdf'
import { getStore } from '@/lib/aeo/premium/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const BASE = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const text = (msg: string, status: number) =>
  new Response(msg, { status, headers: { ...BASE, 'Content-Type': 'text/plain; charset=utf-8' } })

/** PDF do relatorio gerado na hora (Chromium headless), mesmo layout da pagina. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  if (!/^[a-f0-9]{48}$/.test(token)) return text('Relatório não encontrado.', 404)
  const job = await getStore().getByToken(token)
  if (!job || job.status !== 'done' || !job.report) return text('Relatório não encontrado ou ainda em geração.', 404)
  try {
    const pdf = await renderReportPdf(job.report)
    return new Response(new Uint8Array(pdf), {
      headers: {
        ...BASE,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${pdfFilename(job.report.host)}"`,
      },
    })
  } catch (err) {
    console.error('[aeo-premium] PDF on-demand falhou:', err)
    return text('Não foi possível gerar o PDF agora. Tente de novo em instantes ou use Ctrl+P na página do relatório.', 502)
  }
}
