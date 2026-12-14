import { NextResponse } from 'next/server'
import { getBrand, pal } from '@/lib/aeo/brand'
import { createPortalSession } from '@/lib/aeo/monitor/stripe'
import { getMonitorStore } from '@/lib/aeo/monitor/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const page = (title: string, body: string, status: number) =>
  new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${title}</title></head><body style="margin:0;background:${pal.ink};color:${pal.paper};font-family:Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px;"><div><h1 style="font-size:20px;">${title}</h1><p style="color:${pal.dim};font-size:14px;">${body}</p></div></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'private, no-store' } },
  )

/**
 * Atalho para o Customer Portal do Stripe (cancelar, trocar cartao, ver faturas). A sessao do portal expira em
 * minutos, por isso o e-mail e a pagina apontam para ESTA rota, que gera a sessao no clique e redireciona.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params
  if (!/^[a-f0-9]{48}$/.test(token)) return page('Página não encontrada', 'Confira o link do e-mail.', 404)
  const sub = await getMonitorStore().getByToken(token).catch(() => null)
  if (!sub || !sub.stripe_customer_id) return page('Página não encontrada', 'Confira o link do e-mail.', 404)
  try {
    const url = await createPortalSession(sub.stripe_customer_id, token)
    const res = NextResponse.redirect(url, 303)
    res.headers.set('Cache-Control', 'private, no-store')
    res.headers.set('Referrer-Policy', 'no-referrer')
    return res
  } catch (err) {
    console.error('[aeo-monitor] portal do Stripe falhou:', err)
    return page('Não conseguimos abrir o portal agora', `Tente de novo em instantes ou escreva para ${getBrand().email} e cancelamos para você.`, 502)
  }
}
