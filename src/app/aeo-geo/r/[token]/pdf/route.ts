import { getBrand } from '@/lib/aeo/brand'
import { reportExpired } from '@/lib/aeo/premium/config'
import { pdfFilename } from '@/lib/aeo/premium/pdf'
import { getCachedPdf, getOrCreatePdf } from '@/lib/aeo/premium/pdf-cache'
import { rateHit } from '@/lib/aeo/premium/ratelimit'
import { getStore } from '@/lib/aeo/premium/store'
import { getClientIp } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const BASE = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const text = (msg: string, status: number, extra: Record<string, string> = {}) =>
  new Response(msg, { status, headers: { ...BASE, 'Content-Type': 'text/plain; charset=utf-8', ...extra } })

/** PDF do relatorio: servido do cache; so gera (Chromium) na 1a vez, com rate limit na geracao. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  if (!/^[a-f0-9]{48}$/.test(token)) return text('Relatório não encontrado.', 404)
  const job = await getStore().getByToken(token)
  if (!job || job.status !== 'done' || !job.report) return text('Relatório não encontrado ou ainda em geração.', 404)
  if (reportExpired(job)) return text(`Este link expirou. Peça um novo ao ${getBrand().name}.`, 410)

  let pdf = await getCachedPdf(job.id)
  if (!pdf) {
    // Geracao sobe um Chromium: limita por IP e por relatorio (scanners de e-mail abrem links sozinhos).
    const [byIp, byJob] = await Promise.all([
      rateHit('pdf-gen-ip', getClientIp(req), 10, 3600),
      rateHit('pdf-gen-job', job.id, 6, 3600),
    ])
    if (!byIp.allowed || !byJob.allowed) return text('Muitos pedidos de PDF. Tente novamente em alguns minutos.', 429, { 'Retry-After': '600' })
    try {
      pdf = await getOrCreatePdf(job)
    } catch (err) {
      console.error('[aeo-premium] PDF on-demand falhou:', err)
      return text('Não foi possível gerar o PDF agora. Tente de novo em instantes ou use Ctrl+P na página do relatório.', 502)
    }
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      ...BASE,
      'Cache-Control': 'private, max-age=3600',
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${pdfFilename(job.report.host)}"`,
    },
  })
}
