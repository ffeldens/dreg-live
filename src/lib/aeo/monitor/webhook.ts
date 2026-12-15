import 'server-only'
import { asBrand } from '../brand-db'
import type Stripe from 'stripe'
import { sendInternalAlert } from '../premium/email'
import { getStore, newToken } from '../premium/store'
import { MONITOR_PLANS } from './config'
import { addMonthsUtc } from './schedule'
import { PRODUCT_TAG } from './stripe'
import { startMonitorRun } from './run'
import { getMonitorStore } from './store'
import type { SubStatus, SubscriptionRow } from './types'

/** Eventos de assinatura. Nao carregam metadata nossa: o dono e decidido pela existencia da linha no banco. */
const SUBSCRIPTION_EVENTS = new Set(['customer.subscription.updated', 'customer.subscription.deleted', 'invoice.paid'])
const CHECKOUT_EVENTS = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded'])

/** Este evento deve passar pelo tratamento do Monitor (e nao pelo do relatorio avulso)? */
export function isMonitorEvent(event: Stripe.Event): boolean {
  if (SUBSCRIPTION_EVENTS.has(event.type)) return true
  if (CHECKOUT_EVENTS.has(event.type)) {
    const s = event.data.object as Stripe.Checkout.Session
    return s.mode === 'subscription' && s.metadata?.product === PRODUCT_TAG
  }
  return false
}

export interface MonitorOutcome {
  ok: true
  outcome: string
  subscriptionId?: string
  jobId?: string
}

const idOf = (v: string | { id: string } | null | undefined): string | null => (typeof v === 'string' ? v : (v?.id ?? null))
const iso = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null)

/** Status do Stripe -> status interno. null = nao mexer (incomplete etc.: a assinatura ainda nao valeu). */
export function mapStatus(s: string): SubStatus | null {
  switch (s) {
    case 'active':
    case 'trialing':
      return 'active'
    case 'past_due':
    case 'unpaid':
    case 'paused':
      return 'past_due'
    case 'canceled':
      return 'canceled'
    default:
      return null
  }
}

/** id da assinatura de uma fatura (API nova: parent.subscription_details; legado: invoice.subscription). */
function invoiceSubscriptionId(inv: Stripe.Invoice): string | null {
  const legacy = (inv as unknown as { subscription?: string | { id: string } | null }).subscription
  return idOf(inv.parent?.subscription_details?.subscription) ?? idOf(legacy)
}

async function onCheckout(event: Stripe.Event): Promise<MonitorOutcome> {
  const session = event.data.object as Stripe.Checkout.Session
  if (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required') {
    return { ok: true, outcome: `pending:${session.payment_status}` } // aguarda async_payment_succeeded
  }
  const stripeSubId = idOf(session.subscription)
  if (!stripeSubId) return { ok: true, outcome: 'ignored:sem assinatura' }
  const m = session.metadata ?? {}
  const email = (m.email || session.customer_details?.email || session.customer_email || '').trim().toLowerCase()
  const site = (m.site || '').trim()
  const competitors = (m.competitors || '').split(',').map((c) => c.trim()).filter(Boolean)
  if (!email || !site || competitors.length < 1) {
    await sendInternalAlert('Assinatura Monitor paga com dados incompletos: NAO medida', [
      `Session ${session.id}, assinatura ${stripeSubId}, e-mail ${email || '?'}.`,
      `Metadata recebida: site=${site || '?'} concorrentes=${competitors.join(',') || '?'}.`,
      'Confira no Stripe e peça os dados ao cliente.',
    ])
    return { ok: true, outcome: 'incomplete_metadata' }
  }

  const now = new Date()
  const monitors = getMonitorStore()
  const { row, created } = await monitors.upsertFromCheckout({
    stripe_subscription_id: stripeSubId,
    stripe_customer_id: idOf(session.customer),
    status: 'active',
    name: (m.name || '').trim() || email,
    company: (m.company || '').trim() || site,
    email,
    whatsapp: (m.whatsapp || '').trim() || null,
    site_url: site,
    competitors,
    pitch: (m.pitch || '').trim() || null,
    lgpd: true,
    token: newToken(),
    plan_interval: 'month',
    price_cents: MONITOR_PLANS.month.cents,
    next_run_at: addMonthsUtc(now, 1).toISOString(),
    last_run_at: now.toISOString(),
    last_job_id: null,
    cancel_at: null,
    canceled_at: null,
    brand: asBrand(m.brand), // metadata sem marca (pedidos do Sales Club e antigos) = 'salesclub'
  })

  // Primeira medicao imediata. Reentrega do Stripe (created=false) so refaz se a primeira falhou antes de gravar o job.
  if (created || !row.last_job_id) {
    const job = await startMonitorRun(row, 'first', event.livemode)
    await monitors.update(row.id, { last_job_id: job.id, last_run_at: now.toISOString() })
    if (created) {
      await sendInternalAlert(`Nova assinatura do Monitor: ${row.company}`, [
        `${row.name} <${row.email}> | WhatsApp ${row.whatsapp ?? '-'}`,
        `Site: ${row.site_url} | Concorrentes: ${row.competitors.join(', ')}`,
        `Assinatura Stripe ${stripeSubId} | primeira medição: job ${job.id}`,
      ])
    }
    return { ok: true, outcome: created ? 'subscribed' : 'first_run_retried', subscriptionId: row.id, jobId: job.id }
  }
  return { ok: true, outcome: 'duplicate', subscriptionId: row.id }
}

async function onSubscription(event: Stripe.Event): Promise<MonitorOutcome> {
  const sub = event.data.object as Stripe.Subscription
  const monitors = getMonitorStore()
  const row = await monitors.getByStripeId(sub.id)
  if (!row) return { ok: true, outcome: 'ignored:sem assinatura do monitor' }
  if (row.status === 'canceled') return { ok: true, outcome: 'already_canceled', subscriptionId: row.id } // terminal: evento velho nao ressuscita

  if (event.type === 'customer.subscription.deleted') {
    await monitors.update(row.id, {
      status: 'canceled',
      canceled_at: iso(sub.ended_at ?? sub.canceled_at) ?? new Date().toISOString(),
      next_run_at: null,
      cancel_at: null,
    })
    return { ok: true, outcome: 'canceled', subscriptionId: row.id }
  }

  const status = mapStatus(sub.status)
  const patch: Partial<SubscriptionRow> = {
    cancel_at: iso(sub.cancel_at),
    stripe_customer_id: idOf(sub.customer) ?? row.stripe_customer_id,
  }
  if (status) patch.status = status
  if (status === 'canceled') {
    patch.canceled_at = iso(sub.ended_at ?? sub.canceled_at) ?? new Date().toISOString()
    patch.next_run_at = null
    patch.cancel_at = null
  }
  await monitors.update(row.id, patch)
  return { ok: true, outcome: `updated:${status ?? sub.status}`, subscriptionId: row.id }
}

async function onInvoicePaid(event: Stripe.Event): Promise<MonitorOutcome> {
  const stripeSubId = invoiceSubscriptionId(event.data.object as Stripe.Invoice)
  if (!stripeSubId) return { ok: true, outcome: 'ignored:fatura sem assinatura' }
  const monitors = getMonitorStore()
  const row = await monitors.getByStripeId(stripeSubId)
  if (!row) return { ok: true, outcome: 'ignored:sem assinatura do monitor' }
  // A medicao mensal e conduzida pelo cron (next_run_at), nao pela fatura. A fatura paga so reativa quem estava em atraso.
  if (row.status === 'past_due') {
    await monitors.update(row.id, { status: 'active' })
    return { ok: true, outcome: 'reactivated', subscriptionId: row.id }
  }
  return { ok: true, outcome: 'invoice_noted', subscriptionId: row.id }
}

/** Trata um evento do Stripe do Monitor. Lanca em falha transitoria (a rota responde 500 e o Stripe reenvia). */
export async function handleMonitorEvent(event: Stripe.Event): Promise<MonitorOutcome> {
  const out = CHECKOUT_EVENTS.has(event.type)
    ? await onCheckout(event)
    : event.type === 'invoice.paid'
      ? await onInvoicePaid(event)
      : await onSubscription(event)
  await getStore().recordEvent(event.id, { type: event.type, jobId: out.jobId ?? null, outcome: out.outcome }).catch(() => false)
  return out
}
