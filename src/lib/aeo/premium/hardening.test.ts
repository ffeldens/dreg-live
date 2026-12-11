import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import Stripe from 'stripe'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const alerts: string[] = []
const kicks: Array<string | undefined> = []
vi.mock('./lead', () => ({ postPremiumLead: async () => true }))
vi.mock('./kick', () => ({ kick: async (id?: string) => { kicks.push(id); return true } }))
vi.mock('./email', () => ({
  sendPremiumReportEmail: async () => ({ ok: true, id: 'test' }),
  sendCustomerFailureEmail: async () => {},
  sendInternalAlert: async (s: string) => { alerts.push(s) },
}))

import { MemoryStore, getStore, newToken, setStoreForTests } from './store'
import type { JobRow } from './types'

const WH_SECRET = 'whsec_test_secret'

async function newJob(over: Partial<JobRow> = {}, pricingCents?: number): Promise<JobRow> {
  const store = getStore()
  const job = await store.create({
    name: 'Teste', company: 'Empresa', email: 'cliente@exemplo.com', whatsapp: '51999999999',
    site_url: 'salesclub.com.br', competitor_urls: ['rokkets.com.br'], pitch: null, lgpd: true, report_token: newToken(),
  })
  if (pricingCents !== undefined) await store.update(job.id, { state: { answers: {}, pricing: { code: null, cents: pricingCents, fullCents: 9900 } } })
  if (Object.keys(over).length) await store.update(job.id, over)
  return (await store.get(job.id))!
}

beforeEach(() => {
  process.env.AEO_STORE = 'memory'
  process.env.AEO_ADMIN_TOKEN = 'admin-tok'
  process.env.STRIPE_SECRET_KEY = 'sk_test_abc'
  process.env.STRIPE_WEBHOOK_SECRET = WH_SECRET
  delete process.env.AEO_REPORT_TTL_DAYS
  ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined // memoria do store e global ao processo
  setStoreForTests(new MemoryStore())
  alerts.length = 0
  kicks.length = 0
})

function webhookReq(event: Record<string, unknown>) {
  const payload = JSON.stringify(event)
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret: WH_SECRET })
  return new Request('http://x/api/aeo-geo/stripe-webhook', { method: 'POST', headers: { 'stripe-signature': signature }, body: payload })
}
const completed = (jobId: string, amount: number, over: Record<string, unknown> = {}, livemode = false) => ({
  id: `evt_${Math.random().toString(36).slice(2)}`,
  object: 'event',
  type: 'checkout.session.completed',
  livemode,
  data: { object: { id: 'cs_1', object: 'checkout.session', client_reference_id: jobId, metadata: { product: 'aeo-geo-premium', job_id: jobId }, payment_status: 'paid', amount_total: amount, currency: 'brl', ...over } },
})

describe('webhook Stripe', () => {
  it('amount_total diferente do preco gravado no job: NAO ativa e alerta', async () => {
    const { POST } = await import('../../../app/api/aeo-geo/stripe-webhook/route')
    const job = await newJob({}, 4700)
    const r = await POST(webhookReq(completed(job.id, 9900)))
    expect(await r.json()).toMatchObject({ outcome: 'amount_mismatch' })
    expect((await getStore().get(job.id))!.status).toBe('pending_payment')
    expect(alerts.join()).toMatch(/valor diferente/)
    expect(kicks).toEqual([])
  })

  it('amount igual ativa; reentrega do mesmo pagamento vira duplicate sem novo kick', async () => {
    const { POST } = await import('../../../app/api/aeo-geo/stripe-webhook/route')
    const job = await newJob({}, 4700)
    const r1 = await POST(webhookReq(completed(job.id, 4700)))
    expect(await r1.json()).toMatchObject({ outcome: 'paid' })
    expect((await getStore().get(job.id))!.status).toBe('paid')
    const r2 = await POST(webhookReq(completed(job.id, 4700)))
    expect(await r2.json()).toMatchObject({ outcome: 'duplicate' })
    expect(kicks).toEqual([job.id])
  })

  it('evento livemode com chave de teste (e vice-versa) e rejeitado', async () => {
    const { POST } = await import('../../../app/api/aeo-geo/stripe-webhook/route')
    const job = await newJob({}, 4700)
    expect((await POST(webhookReq(completed(job.id, 4700, {}, true)))).status).toBe(400)
    process.env.STRIPE_SECRET_KEY = 'sk_live_abc'
    expect((await POST(webhookReq(completed(job.id, 4700, {}, false)))).status).toBe(400)
    expect((await getStore().get(job.id))!.status).toBe('pending_payment')
  })

  it('pagamento assincrono pendente e produto de outra venda nao ativam; assinatura invalida da 400', async () => {
    const { POST } = await import('../../../app/api/aeo-geo/stripe-webhook/route')
    const job = await newJob({}, 4700)
    expect(await (await POST(webhookReq(completed(job.id, 4700, { payment_status: 'unpaid' })))).json()).toMatchObject({ pending: 'unpaid' })
    expect(await (await POST(webhookReq(completed(job.id, 4700, { metadata: { product: 'outro' } })))).json()).toMatchObject({ ignored: 'outro produto' })
    const bad = new Request('http://x/w', { method: 'POST', headers: { 'stripe-signature': 't=1,v1=abc' }, body: '{}' })
    expect((await POST(bad)).status).toBe(400)
    expect((await getStore().get(job.id))!.status).toBe('pending_payment')
  })
})

describe('countFreeByEmail', () => {
  it('conta so jobs de preco 0 do e-mail, sem diferenciar caixa', async () => {
    const store = getStore()
    await newJob({}, 0)
    await newJob({}, 0)
    await newJob({}, 4700)
    const other = await store.create({ name: 'x', company: 'y', email: 'outro@exemplo.com', whatsapp: '', site_url: 'a.com', competitor_urls: ['b.com'], pitch: null, lgpd: true, report_token: newToken() })
    await store.update(other.id, { state: { answers: {}, pricing: { code: 'X', cents: 0, fullCents: 9900 } } })
    expect(await store.countFreeByEmail('CLIENTE@exemplo.com')).toBe(2)
    expect(await store.countFreeByEmail('outro@exemplo.com')).toBe(1)
    expect(await store.countFreeByEmail('ninguem@exemplo.com')).toBe(0)
  })
})

describe('expiracao (410) e revoke_token', () => {
  const old = () => new Date(Date.now() - 40 * 86_400_000).toISOString()
  const ctx = (token: string) => ({ params: Promise.resolve({ token }) })

  it('pagina e PDF devolvem 410 depois do TTL e voltam a servir sem TTL', async () => {
    const { GET: page } = await import('../../../app/aeo-geo/r/[token]/route')
    const { GET: pdf } = await import('../../../app/aeo-geo/r/[token]/pdf/route')
    const job = await newJob({ status: 'done', finished_at: old(), report: { host: 'salesclub.com.br' } as never })
    process.env.AEO_REPORT_TTL_DAYS = '30'
    expect((await page(new Request('http://x'), ctx(job.report_token))).status).toBe(410)
    expect((await pdf(new Request('http://x'), ctx(job.report_token))).status).toBe(410)
    delete process.env.AEO_REPORT_TTL_DAYS
    expect((await pdf(new Request('http://x'), ctx('z'.repeat(48)))).status).toBe(404)
  })

  it('revoke_token troca o token: o antigo passa a dar 404 e o novo resolve o mesmo job', async () => {
    const { POST } = await import('../../../app/api/aeo-premium/admin/route')
    const { GET: page } = await import('../../../app/aeo-geo/r/[token]/route')
    const job = await newJob({ status: 'processing' })
    const req = (auth: string) => new Request('http://x/admin', { method: 'POST', headers: { authorization: auth }, body: JSON.stringify({ action: 'revoke_token', jobId: job.id }) })
    expect((await POST(req('Bearer errado'))).status).toBe(401)
    const res = await POST(req('Bearer admin-tok'))
    const body = await res.json()
    expect(body.report_token).toMatch(/^[a-f0-9]{48}$/)
    expect(body.report_token).not.toBe(job.report_token)
    expect((await page(new Request('http://x'), ctx(job.report_token))).status).toBe(404)
    expect((await getStore().getByToken(body.report_token))!.id).toBe(job.id)
  })

  it('AEO_ADMIN_TOKEN com quebra de linha no fim ainda autentica', async () => {
    process.env.AEO_ADMIN_TOKEN = 'admin-tok\n'
    const { isAdmin } = await import('./auth')
    expect(isAdmin(new Request('http://x', { headers: { authorization: 'Bearer admin-tok' } }))).toBe(true)
  })
})

describe('admin reprocess', () => {
  const post = async (body: Record<string, unknown>, auth = 'Bearer admin-tok') => {
    const { POST } = await import('../../../app/api/aeo-premium/admin/route')
    return POST(new Request('http://x/admin', { method: 'POST', headers: { authorization: auth }, body: JSON.stringify(body) }))
  }
  const done = () => newJob({
    status: 'done', stage: 'deliver', paid_at: new Date().toISOString(), finished_at: new Date().toISOString(),
    email_sent_at: '2026-12-10T10:00:00.000Z', email_id: 'em_1', attempts: 2, error: 'x',
    state: { answers: { '1:gpt': { q: 1, engine: 'gpt', text: 'ok', citations: [], mentions: {} } } } as never,
  })

  it('exige Bearer do admin', async () => {
    const job = await done()
    expect((await post({ action: 'reprocess', jobId: job.id }, 'Bearer errado')).status).toBe(401)
    expect(kicks).toHaveLength(0)
  })

  it('job done volta a technical/paid, zera finished_at, preserva e-mail e respostas e dispara', async () => {
    const job = await done()
    const res = await post({ action: 'reprocess', jobId: job.id })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ ok: true, stage: 'technical', kicked: true })
    const j = (await getStore().get(job.id))!
    expect(j).toMatchObject({ status: 'paid', stage: 'technical', finished_at: null, attempts: 0, error: null, locked_until: null })
    expect(j.email_sent_at).toBe('2026-12-10T10:00:00.000Z')
    expect(j.email_id).toBe('em_1')
    expect(Object.keys(j.state.answers)).toEqual(['1:gpt'])
    expect(kicks).toEqual([job.id])
  })

  it('aceita stage=report e rejeita outros stages', async () => {
    const job = await done()
    expect((await (await post({ action: 'reprocess', jobId: job.id, stage: 'report' })).json()).stage).toBe('report')
    expect((await getStore().get(job.id))!.stage).toBe('report')
    expect((await post({ action: 'reprocess', jobId: job.id, stage: 'extract' })).status).toBe(400)
  })

  it('apaga o PDF em cache', async () => {
    const pdfCache = await import('./pdf-cache')
    const spy = vi.spyOn(pdfCache, 'deletePdf')
    const job = await done()
    await post({ action: 'reprocess', jobId: job.id })
    expect(spy).toHaveBeenCalledWith(job.id)
    spy.mockRestore()
  })

  it('recusa job inexistente (404), nao pago (409) e failed/processing (409)', async () => {
    expect((await post({ action: 'reprocess', jobId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404)
    const unpaid = await newJob({ status: 'pending_payment' as never })
    expect((await post({ action: 'reprocess', jobId: unpaid.id })).status).toBe(409)
    const failed = await newJob({ status: 'failed', paid_at: new Date().toISOString() })
    expect((await post({ action: 'reprocess', jobId: failed.id })).status).toBe(409)
    const proc = await newJob({ status: 'processing', paid_at: new Date().toISOString() })
    expect((await post({ action: 'reprocess', jobId: proc.id })).status).toBe(409)
    expect(kicks).toHaveLength(0)
  })
})

describe('stripHidden em HTML real', () => {
  it('remove texto oculto (atributo, aria, style, classe hidden) e mantem o que so some em breakpoint', async () => {
    const { stripHidden, briefFromHtml } = await vi.importActual<typeof import('./site-text')>('./site-text')
    const html = `<html><head><title>Acme</title></head><body>
      <nav class="hidden md:flex"><a>MENU_DESKTOP</a></nav>
      <button class="md:hidden">MENU_MOBILE</button>
      <section class="hidden-xs data-hidden"><h2>SECAO_VISIVEL</h2></section>
      <div class="d-none d-md-block">BOOTSTRAP_VISIVEL</div>
      <div class="foo hidden"><p>INJECAO_CLASSE</p></div>
      <div class="d-none">INJECAO_BOOTSTRAP</div>
      <div hidden><div>x</div>INJECAO_ATTR</div>
      <p aria-hidden="true">INJECAO_ARIA</p>
      <span style='visibility: hidden'>INJECAO_STYLE</span>
      <img src="a.png" hidden><p>DEPOIS_DE_VOID</p>
      <h1>Titulo real</h1></body></html>`
    const out = stripHidden(html)
    for (const keep of ['MENU_DESKTOP', 'MENU_MOBILE', 'SECAO_VISIVEL', 'BOOTSTRAP_VISIVEL', 'DEPOIS_DE_VOID', 'Titulo real']) expect(out).toContain(keep)
    expect(out).not.toMatch(/INJECAO_/)
    expect(briefFromHtml('acme.com', html).text).not.toMatch(/INJECAO_/)
  })
})

describe('safe-fetch (conexao fixada no IP validado)', () => {
  let server: Server
  it('busca legitima: Host do dominio, IPv4 tentado antes do IPv6, redirect revalidado', async () => {
    const seen: Array<{ host?: string; url?: string }> = []
    server = createServer((req, res) => {
      seen.push({ host: req.headers.host, url: req.url })
      if (req.url === '/') {
        res.writeHead(301, { Location: '/destino?x=1' })
        return res.end()
      }
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end('<h1>ola</h1>')
    })
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
    const port = (server.address() as AddressInfo).port
    vi.resetModules()
    vi.doMock('./../url-safety', () => ({
      assertPublicHostname: () => {},
      // 1o endereco IPv6 (sem rota/ouvinte), 2o IPv4 que responde: tem de funcionar.
      resolvePublic: async () => [{ address: '::1', family: 6 }, { address: '127.0.0.1', family: 4 }],
    }))
    const { safeFetch } = await import('../safe-fetch')
    const r = await safeFetch(`http://www.exemplo-publico.com.br:${port}/`, { timeoutMs: 4000 })
    expect(r).toMatchObject({ ok: true, status: 200, body: '<h1>ola</h1>' })
    expect(r.finalUrl).toContain('/destino?x=1')
    expect(seen[0]!.host).toBe(`www.exemplo-publico.com.br:${port}`)
    expect(seen[1]!.url).toBe('/destino?x=1')
    await new Promise((r2) => server.close(r2))
    vi.doUnmock('./../url-safety')
    vi.resetModules()
  })

  it('todos os IPs falhando vira { ok: false }, sem lancar', async () => {
    vi.resetModules()
    vi.doMock('./../url-safety', () => ({
      assertPublicHostname: () => {},
      resolvePublic: async () => [{ address: '127.0.0.1', family: 4 }],
    }))
    const { safeFetch } = await import('../safe-fetch')
    const r = await safeFetch('http://exemplo-publico.com.br:1/', { timeoutMs: 2000 })
    expect(r.ok).toBe(false)
    vi.doUnmock('./../url-safety')
    vi.resetModules()
  })
})
