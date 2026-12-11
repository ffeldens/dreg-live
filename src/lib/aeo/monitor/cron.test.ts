import { beforeEach, describe, expect, it, vi } from 'vitest'

const kicks: Array<string | undefined> = []
const mails: Array<{ subject: string }> = []
vi.mock('server-only', () => ({}))
vi.mock('../premium/kick', () => ({ kick: async (id?: string) => { kicks.push(id); return true } }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async (a: { subject: string }) => { mails.push(a); return { data: { id: 'm' }, error: null } } } } }))

import { GET } from '@/app/api/aeo-monitor/cron/route'
import vercel from '../../../../vercel.json'
import { MemoryStore, getStore, newToken, setStoreForTests } from '../premium/store'
import { runDueSubscriptions } from './cron'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'
import type { NewSubscription } from './types'

const NOW = new Date('2027-01-11T12:00:00Z')
const newSub = (over: Partial<NewSubscription> = {}): NewSubscription => ({
  stripe_subscription_id: `sub_${Math.random().toString(36).slice(2)}`, stripe_customer_id: 'cus_1', status: 'active', name: 'Maria', company: 'Acme',
  email: 'maria@acme.com.br', whatsapp: '11999998888', site_url: 'acme.com.br', competitors: ['rival.com.br'], pitch: null, lgpd: true, token: newToken(),
  plan_interval: 'month', price_cents: 19700, next_run_at: '2027-01-11T11:00:00.000Z', last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null, ...over,
})
const req = (auth?: string) => new Request('https://x.test/api/aeo-monitor/cron', { headers: auth ? { authorization: auth } : {} })

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.AEO_ADMIN_TOKEN = 'admin-tok'
  process.env.CRON_SECRET = 'cron-sec'
  process.env.RESEND_API_KEY = 'rk'
  delete process.env.AEO_MONITOR_ENABLED
  kicks.length = 0
  mails.length = 0
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
  resetMonitorMemory()
  setStoreForTests(new MemoryStore())
  setMonitorStoreForTests(new MemoryMonitorStore())
})

describe('re-medicao mensal', () => {
  it('cria job novo para quem venceu, avanca next_run_at +1 mes e dispara', async () => {
    const { row } = await getMonitorStore().upsertFromCheckout(newSub())
    const out = await runDueSubscriptions(NOW)
    expect(out).toMatchObject({ due: 1, failed: 0 })
    expect(out.started).toHaveLength(1)
    const after = (await getMonitorStore().getById(row.id))!
    expect(after.next_run_at).toBe('2027-02-11T11:00:00.000Z')
    expect(after.last_job_id).toBe(out.started[0]!.jobId)
    const job = (await getStore().get(after.last_job_id!))!
    expect(job.payment_ref).toMatchObject({ provider: 'monitor', subscription_id: row.id, kind: 'monthly' })
    expect(job.status).toBe('paid')
    expect(kicks).toEqual([job.id])
  })

  it('segunda passada no mesmo dia nao duplica a rodada', async () => {
    await getMonitorStore().upsertFromCheckout(newSub())
    await runDueSubscriptions(NOW)
    const again = await runDueSubscriptions(new Date(NOW.getTime() + 3_600_000))
    expect(again.due).toBe(0)
    expect(await getStore().list(10)).toHaveLength(1)
  })

  it('duas execucoes simultaneas: so uma pega a assinatura (trava otimista)', async () => {
    await getMonitorStore().upsertFromCheckout(newSub())
    const [a, b] = await Promise.all([runDueSubscriptions(NOW), runDueSubscriptions(NOW)])
    expect(a.started.length + b.started.length).toBe(1)
    expect(await getStore().list(10)).toHaveLength(1)
  })

  it('ignora cancelada, em atraso, ainda nao vencida e com fim agendado no ciclo', async () => {
    const m = getMonitorStore()
    await m.upsertFromCheckout(newSub({ status: 'canceled', next_run_at: null }))
    await m.upsertFromCheckout(newSub({ status: 'past_due' }))
    await m.upsertFromCheckout(newSub({ next_run_at: '2027-01-20T00:00:00.000Z' }))
    await m.upsertFromCheckout(newSub({ cancel_at: '2027-01-11T10:00:00.000Z' }))
    const out = await runDueSubscriptions(NOW)
    expect(out.started).toHaveLength(0)
    expect(await getStore().list(10)).toHaveLength(0)
  })

  it('falha ao criar o job devolve a data antiga e avisa; a proxima passada tenta de novo', async () => {
    const { row } = await getMonitorStore().upsertFromCheckout(newSub())
    const spy = vi.spyOn(getStore(), 'markPaid').mockResolvedValueOnce(null)
    const out = await runDueSubscriptions(NOW)
    expect(out.failed).toBe(1)
    expect((await getMonitorStore().getById(row.id))!.next_run_at).toBe('2027-01-11T11:00:00.000Z')
    expect(mails.some((m) => /re-medição falhou/.test(m.subject))).toBe(true)
    spy.mockRestore()
    expect((await runDueSubscriptions(NOW)).started).toHaveLength(1)
  })
})

describe('rota /api/aeo-monitor/cron', () => {
  it('401 sem credencial; vercel.json agenda a rota diariamente', async () => {
    expect((await GET(req())).status).toBe(401)
    expect((vercel as { crons: { path: string; schedule: string }[] }).crons).toContainEqual({ path: '/api/aeo-monitor/cron', schedule: '0 11 * * *' })
  })

  it('sem AEO_MONITOR_ENABLED ignora (nao cria job); com a flag, roda', async () => {
    await getMonitorStore().upsertFromCheckout(newSub({ next_run_at: '2020-01-01T00:00:00.000Z' }))
    const off = await GET(req('Bearer cron-sec'))
    expect(await off.json()).toEqual({ disabled: true })
    expect(await getStore().list(10)).toHaveLength(0)
    process.env.AEO_MONITOR_ENABLED = ' 1 ' // com espacos: a env e lida com trim
    const on = await GET(req('Bearer cron-sec'))
    expect(await on.json()).toMatchObject({ due: 1, failed: 0 })
    expect(await getStore().list(10)).toHaveLength(1)
  })
})
