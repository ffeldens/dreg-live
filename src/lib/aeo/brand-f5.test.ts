import { beforeEach, describe, expect, it, vi } from 'vitest'

const sent: Array<Record<string, unknown>> = []
vi.mock('server-only', () => ({}))
vi.mock('resend', () => ({ Resend: class { emails = { send: async (a: Record<string, unknown>) => { sent.push(a); return { data: { id: 'm' }, error: null } } } } }))
vi.mock('./premium/kick', () => ({ kick: async () => true }))

import { MemoryMonitorStore, setMonitorStoreForTests } from './monitor/store'
import { sendInternalAlert } from './premium/email'
import { processJob } from './premium/pipeline'
import { MemoryStore, getStore, newToken, setStoreForTests } from './premium/store'
import { asBrand, isMissingBrandColumn } from './brand-db'
import { replyToField } from './reply-to'

const base = { name: 'T', company: 'E', email: 'c@x.com', whatsapp: null, site_url: 'a.com', competitor_urls: ['b.com'], pitch: null, lgpd: true }
const mk = async (brand?: 'salesclub' | 'vejaia') => {
  const j = await getStore().create({ ...base, report_token: newToken(), ...(brand ? { brand } : {}) })
  await getStore().markPaid(j.id, { provider: 'admin' })
  return j
}

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.RESEND_API_KEY = 'rk'
  delete process.env.BRAND
  delete process.env.NEXT_PUBLIC_BRAND
  delete process.env.RESEND_REPLY_TO
  sent.length = 0
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
  setStoreForTests(new MemoryStore())
  setMonitorStoreForTests(new MemoryMonitorStore())
})

describe('F5: marca na fila', () => {
  it('job novo leva a marca da instancia; sem BRAND = salesclub', async () => {
    expect((await mk()).brand).toBe('salesclub')
    process.env.BRAND = 'vejaia'
    expect((await mk()).brand).toBe('vejaia')
  })

  it('cada instancia so pega jobs da propria marca', async () => {
    const sc = await mk('salesclub')
    const vj = await mk('vejaia')
    expect(await getStore().nextRunnableId('salesclub')).toBe(sc.id)
    expect(await getStore().nextRunnableId('vejaia')).toBe(vj.id)
    process.env.BRAND = 'vejaia'
    expect(await getStore().nextRunnableId()).toBe(vj.id)
  })

  it('job sem marca (antigo) conta como salesclub', async () => {
    const j = await mk()
    ;(globalThis as unknown as { __aeoMem: { jobs: Map<string, { brand?: string }> } }).__aeoMem.jobs.get(j.id)!.brand = undefined
    expect(await getStore().nextRunnableId('vejaia')).toBeNull()
    expect(await getStore().nextRunnableId('salesclub')).toBe(j.id)
  })

  it('processJob recusa job de outra marca sem pegar o lock', async () => {
    const vj = await mk('vejaia') // instancia = salesclub
    const r = await processJob(vj.id)
    expect(r.idle).toBe(true)
    expect((await getStore().get(vj.id))!.status).toBe('paid')
  })

  it('erro de coluna ausente e reconhecido; outros erros nao', () => {
    expect(isMissingBrandColumn({ code: '42703', message: 'column aeo_premium_jobs.brand does not exist' })).toBe(true)
    expect(isMissingBrandColumn({ code: 'PGRST204', message: "Could not find the 'brand' column of 'aeo_leads' in the schema cache" })).toBe(true)
    expect(isMissingBrandColumn({ code: '23505', message: 'duplicate key' })).toBe(false)
    expect(isMissingBrandColumn(null)).toBe(false)
    expect(asBrand(undefined)).toBe('salesclub')
    expect(asBrand('vejaia')).toBe('vejaia')
  })
})

describe('F5: monitor por marca', () => {
  it('listDue filtra pela marca', async () => {
    const m = new MemoryMonitorStore()
    const sub = (id: string, brand?: 'vejaia') => ({
      stripe_subscription_id: id, stripe_customer_id: null, status: 'active' as const, name: 'M', company: 'A', email: 'm@a.com', whatsapp: null,
      site_url: 'a.com', competitors: ['b.com'], pitch: null, lgpd: true, token: newToken(), plan_interval: 'month' as const, price_cents: 19700,
      next_run_at: '2027-01-01T00:00:00.000Z', last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null, ...(brand ? { brand } : {}),
    })
    await m.upsertFromCheckout(sub('s1'))
    await m.upsertFromCheckout(sub('s2', 'vejaia'))
    const now = '2027-02-01T00:00:00.000Z'
    expect((await m.listDue(now, 10, 'salesclub')).map((r) => r.stripe_subscription_id)).toEqual(['s1'])
    expect((await m.listDue(now, 10, 'vejaia')).map((r) => r.stripe_subscription_id)).toEqual(['s2'])
  })
})

describe('Reply-To (RESEND_REPLY_TO)', () => {
  it('sem env, o payload do Resend nao tem replyTo', async () => {
    expect(replyToField()).toEqual({})
    await sendInternalAlert('x', ['y'])
    expect(sent).toHaveLength(1)
    expect('replyTo' in sent[0]!).toBe(false)
  })

  it('com env (com espacos), o payload leva replyTo aparado', async () => {
    process.env.RESEND_REPLY_TO = '  felipe@feldens.com \n'
    await sendInternalAlert('x', ['y'])
    expect(sent[0]!.replyTo).toBe('felipe@feldens.com')
  })

  it('env so com espacos = como ausente', () => {
    process.env.RESEND_REPLY_TO = '   '
    expect(replyToField()).toEqual({})
  })
})
