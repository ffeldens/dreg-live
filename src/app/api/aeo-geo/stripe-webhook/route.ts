import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { activateJob } from '@/lib/aeo/premium/activate'
import { sendInternalAlert } from '@/lib/aeo/premium/email'
import { getStore } from '@/lib/aeo/premium/store'
import { getStripe } from '@/lib/aeo/premium/stripe'
import { handleMonitorEvent, isMonitorEvent } from '@/lib/aeo/monitor/webhook'

export const runtime = 'nodejs'
export const maxDuration = 30

const HANDLED = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded'])

export async function POST(req: Request) {
  const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim()
  const sig = req.headers.get('stripe-signature')
  if (!secret || !sig) return NextResponse.json({ error: 'Webhook não configurado.' }, { status: 400 })

  const raw = await req.text() // corpo CRU: a assinatura cobre os bytes exatos
  let event: Stripe.Event
  try {
    event = getStripe(true).webhooks.constructEvent(raw, sig, secret)
  } catch {
    return NextResponse.json({ error: 'Assinatura inválida.' }, { status: 400 })
  }
  // Modo do evento tem de bater com o da chave configurada (live x test): evento de teste nao ativa job em producao.
  const key = (process.env.STRIPE_SECRET_KEY || '').trim()
  const keyLive = /^(sk|rk)_live_/.test(key)
  const keyTest = /^(sk|rk)_test_/.test(key)
  if ((keyLive && event.livemode !== true) || (keyTest && event.livemode === true)) {
    console.error(`[aeo-premium] webhook com livemode=${event.livemode} incompativel com a chave configurada (${keyLive ? 'live' : 'test'}); evento ${event.id} rejeitado.`)
    return NextResponse.json({ error: 'modo do evento incompatível' }, { status: 400 })
  }
  // Assinaturas do Monitor (checkout em mode subscription + eventos de assinatura/fatura) tem tratamento proprio.
  // Nao depende da flag AEO_MONITOR_ENABLED: quem ja pagou nao pode ficar sem processamento se a flag for desligada.
  if (isMonitorEvent(event)) {
    try {
      return NextResponse.json(await handleMonitorEvent(event))
    } catch (err) {
      console.error('[aeo-monitor] webhook Stripe falhou:', err)
      return NextResponse.json({ error: 'erro interno' }, { status: 500 }) // Stripe reenvia
    }
  }
  if (!HANDLED.has(event.type)) return NextResponse.json({ ok: true, ignored: event.type })

  const session = event.data.object as Stripe.Checkout.Session
  // A conta Stripe pode vender outras coisas: so tratamos o que e do premium.
  if (session.metadata?.product !== 'aeo-geo-premium') return NextResponse.json({ ok: true, ignored: 'outro produto' })
  const jobId = session.client_reference_id || session.metadata?.job_id
  if (session.payment_status !== 'paid') {
    // Pix/boleto assincrono: aguardamos async_payment_succeeded.
    return NextResponse.json({ ok: true, pending: session.payment_status })
  }
  if (!jobId) return NextResponse.json({ ok: true, ignored: 'sem job' })

  const store = getStore()
  try {
    // O valor pago precisa ser o preco gravado no job (anti adulteracao de preco / codigo).
    const pre = await store.get(jobId)
    const expected = pre?.state.pricing?.cents
    if (pre && expected !== undefined && session.amount_total !== expected) {
      await store.recordEvent(event.id, { type: event.type, jobId, outcome: 'amount_mismatch' }).catch(() => false)
      await sendInternalAlert('Pagamento Stripe com valor diferente do job: NAO ativado', [
        `Job ${jobId}: esperado ${expected} centavos, Stripe cobrou ${session.amount_total} (session ${session.id}).`,
        'Confira no Stripe; para liberar manualmente use POST /api/aeo-premium/admin {"action":"mark_paid"}.',
      ])
      return NextResponse.json({ ok: true, outcome: 'amount_mismatch' })
    }
    const job = await activateJob(jobId, {
      provider: 'stripe',
      event_id: event.id,
      livemode: event.livemode,
      session_id: session.id,
      payment_intent: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      amount_total: session.amount_total,
      currency: session.currency,
      customer_email: session.customer_details?.email ?? session.customer_email ?? null,
    })
    const outcome = job ? 'paid' : (await store.get(jobId)) ? 'duplicate' : 'job_not_found'
    await store.recordEvent(event.id, { type: event.type, jobId, outcome }).catch(() => false)
    if (outcome === 'job_not_found') {
      await sendInternalAlert('Pagamento Stripe sem job correspondente', [
        `Session ${session.id}, job_id ${jobId}, e-mail ${session.customer_details?.email ?? '?'}, valor ${session.amount_total}.`,
      ])
    }
    return NextResponse.json({ ok: true, outcome })
  } catch (err) {
    console.error('[aeo-premium] webhook Stripe falhou:', err)
    return NextResponse.json({ error: 'erro interno' }, { status: 500 }) // Stripe reenvia
  }
}
