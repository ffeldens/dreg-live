import { beforeEach, describe, expect, it, vi } from 'vitest'

const kicks: Array<string | undefined> = []
vi.mock('server-only', () => ({}))
vi.mock('./kick', () => ({ kick: async (id?: string) => { kicks.push(id); return true } }))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void fn }))

import { GET } from '@/app/api/aeo-premium/cron/route'
import { isCron } from './auth'
import { MemoryStore, getStore, newToken, setStoreForTests } from './store'

const req = (auth?: string) => new Request('https://x.test/api/aeo-premium/cron', { headers: auth ? { authorization: auth } : {} })

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.AEO_ADMIN_TOKEN = 'admin-tok'
  process.env.CRON_SECRET = 'cron-sec'
  kicks.length = 0
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
  setStoreForTests(new MemoryStore())
})

describe('cron de resgate', () => {
  it('sem Authorization (cron da Vercel sem CRON_SECRET) e 401; com o Bearer certo passa', () => {
    expect(isCron(req())).toBe(false)
    expect(isCron(req('Bearer errado'))).toBe(false)
    expect(isCron(req('Bearer cron-sec'))).toBe(true)
  })

  it('religa job em processing com lock vencido (o caso do job parado em technical)', async () => {
    const store = getStore()
    const job = await store.create({
      name: 'T', company: 'E', email: 'c@e.com', whatsapp: '51999999999',
      site_url: 'a.com.br', competitor_urls: ['b.com.br'], pitch: null, lgpd: true, report_token: newToken(),
    })
    await store.update(job.id, { status: 'processing', stage: 'technical', locked_until: null })
    const res = await GET(req('Bearer cron-sec'))
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ kicked: job.id, ok: true })
    expect(kicks).toEqual([job.id])
  })

  it('401 sem credencial e nao dispara nada', async () => {
    expect((await GET(req())).status).toBe(401)
    expect(kicks).toEqual([])
  })
})
