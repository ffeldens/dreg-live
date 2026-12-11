import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const portal = vi.fn(async (_customer: string, _token: string) => 'https://billing.stripe.com/p/session/abc')
vi.mock('./stripe', async (orig) => ({ ...(await orig<typeof import('./stripe')>()), createPortalSession: (c: string, t: string) => portal(c, t) }))

import { GET as evolution } from '@/app/aeo-geo/m/[token]/route'
import { GET as portalRoute } from '@/app/aeo-geo/m/[token]/portal/route'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { MemoryStore, newToken, setStoreForTests } from '../premium/store'
import { renderEvolution } from './evolution-html'
import { MemoryMonitorStore, getMonitorStore, resetMonitorMemory, setMonitorStoreForTests } from './store'
import { round } from './helpers.test-util'
import type { RoundRow, SubscriptionRow } from './types'

const baseSub = (over: Partial<SubscriptionRow> = {}): SubscriptionRow => ({
  id: 'id1', created_at: '2026-12-11T12:00:00Z', updated_at: '2026-12-11T12:00:00Z', stripe_subscription_id: 'sub_1', stripe_customer_id: 'cus_1', status: 'active',
  name: 'Maria', company: 'Acme', email: 'm@acme.com.br', whatsapp: null, site_url: 'acme.com.br', competitors: ['rival.com.br'], pitch: null, lgpd: true,
  token: newToken(), plan_interval: 'month', price_cents: 19700, next_run_at: '2027-01-11T11:00:00Z', last_run_at: null, last_job_id: null, cancel_at: null, canceled_at: null, ...over,
})
const rr = (n: number, c: number, r: number, status: RoundRow['status'] = 'done'): RoundRow => ({
  jobId: `j${n}`, reportToken: String(n).repeat(48).slice(0, 48), createdAt: `2027-0${n}-11T11:00:00Z`, finishedAt: `2027-0${n}-11T11:30:00Z`, status,
  report: status === 'done' ? round(`2027-0${n}-11T11:00:00Z`, [['client', 'Acme', 'acme.com.br', c, c], ['c1', 'Rival', 'rival.com.br', r, r]]) : null,
})

describe('pagina de evolucao (HTML)', () => {
  it('mostra placar, deltas, serie e link de cada relatorio', () => {
    const html = renderEvolution(baseSub(), [rr(1, 50, 30), rr(2, 40, 45)], { portalHref: 'https://x/portal' })
    expect(html).toContain('caiu 10 pontos')
    expect(html).toContain('subiu 15 pontos')
    expect(html).toContain('Alerta de ultrapassagem')
    expect(html).toContain('<polyline')
    expect(html).toContain('Assinatura ativa.')
    expect(html).toContain('noindex')
    expect(html.match(/Abrir relatório completo/g)).toHaveLength(2)
    expect(html).not.toMatch(/[\u2013\u2014]/)
  })
  it('primeira rodada: sem comparacao e sem alerta; aguardando: atualiza sozinha', () => {
    const one = renderEvolution(baseSub(), [rr(1, 50, 30)], { portalHref: 'p' })
    expect(one).toContain('primeira medição')
    expect(one).not.toContain('Alerta de ultrapassagem')
    const none = renderEvolution(baseSub(), [rr(1, 0, 0, 'processing')], { portalHref: 'p' })
    expect(none).toContain('http-equiv="refresh"')
    expect(none).toContain('Em andamento')
  })
  it('1 rodada: leaderboard com cliente destacado, grafico de 1 ponto e aviso de tendencia, sem quebrar', () => {
    const html = renderEvolution(baseSub(), [rr(1, 50, 30)], { portalHref: 'p' })
    expect(html).toContain('Placar da última medição')
    expect(html).toContain('Acme (você)')
    expect(html).toContain('Rival')
    expect(html).toContain('A tendência aparece a partir da 2ª medição')
    expect(html).toContain('<circle')
    expect(html).not.toContain('NaN')
    expect(html).not.toContain('Evolução do share of voice')
    expect(html).not.toMatch(/[\u2013\u2014]/)
  })
  it('2 rodadas: setas de variacao, grafico de presenca com cliente e concorrente', () => {
    const html = renderEvolution(baseSub(), [rr(1, 50, 30), rr(2, 40, 45)], { portalHref: 'p' })
    expect(html).toContain('&#9660;')
    expect(html).toContain('&#9650;')
    expect(html).toContain('Tendência da presença')
    expect(html).not.toContain('A tendência aparece a partir da 2ª medição')
    expect(html).toContain('Evolução do share of voice')
    expect(html.match(/<polyline/g)!.length).toBeGreaterThanOrEqual(4)
    expect(html).not.toContain('m@acme.com.br')
  })
  it('estados da assinatura: cancelada, pagamento pendente e cancelamento agendado', () => {
    expect(renderEvolution(baseSub({ status: 'canceled', canceled_at: '2027-02-01T00:00:00Z' }), [rr(1, 50, 30)], { portalHref: 'p' })).toContain('Assinatura cancelada')
    expect(renderEvolution(baseSub({ status: 'past_due' }), [rr(1, 50, 30)], { portalHref: 'p' })).toContain('Pagamento pendente')
    expect(renderEvolution(baseSub({ cancel_at: '2027-03-01T00:00:00Z' }), [rr(1, 50, 30)], { portalHref: 'p' })).toContain('Cancelamento agendado')
  })
  it('escapa HTML vindo do formulario', () => {
    expect(renderEvolution(baseSub({ company: '<script>x</script>' }), [], { portalHref: 'p' })).not.toContain('<script>x')
  })
})

describe('rotas /aeo-geo/m/[token]', () => {
  beforeEach(() => {
    process.env.AEO_STORE = 'memory'
    ;(globalThis as { __aeoMem?: unknown }).__aeoMem = undefined
    resetMonitorMemory()
    setStoreForTests(new MemoryStore())
    setMonitorStoreForTests(new MemoryMonitorStore())
    portal.mockClear()
  })
  const ctx = (token: string) => ({ params: Promise.resolve({ token }) })
  const seed = async () => {
    const { row } = await getMonitorStore().upsertFromCheckout({ ...baseSub(), id: undefined, created_at: undefined, updated_at: undefined } as never)
    return row
  }

  it('token invalido ou desconhecido e 404 com noindex', async () => {
    expect((await evolution(new Request('https://x'), ctx('abc'))).status).toBe(404)
    const r = await evolution(new Request('https://x'), ctx(newToken()))
    expect(r.status).toBe(404)
    expect(r.headers.get('x-robots-tag')).toContain('noindex')
  })
  it('token valido renderiza a pagina; funciona mesmo com a flag desligada', async () => {
    delete process.env.AEO_MONITOR_ENABLED
    const row = await seed()
    const r = await evolution(new Request('https://x'), ctx(row.token))
    expect(r.status).toBe(200)
    expect(await r.text()).toContain('Evolução da visibilidade em IAs')
  })
  it('portal: gera a sessao do Stripe no clique e redireciona 303', async () => {
    const row = await seed()
    const r = await portalRoute(new Request('https://x'), ctx(row.token))
    expect(r.status).toBe(303)
    expect(r.headers.get('location')).toBe('https://billing.stripe.com/p/session/abc')
    expect(portal).toHaveBeenCalledWith('cus_1', row.token)
  })
  it('portal: falha do Stripe vira pagina amigavel; sem customer e 404', async () => {
    const row = await seed()
    portal.mockRejectedValueOnce(new Error('portal nao configurado'))
    expect((await portalRoute(new Request('https://x'), ctx(row.token))).status).toBe(502)
    await getMonitorStore().update(row.id, { stripe_customer_id: null })
    expect((await portalRoute(new Request('https://x'), ctx(row.token))).status).toBe(404)
  })
})

describe('descoberta (robots e sitemap)', () => {
  it('paginas de assinante ficam fora de robots; LP no sitemap so com a flag', () => {
    const rule = (robots().rules as { disallow: string[] }[])[0]!
    expect(rule.disallow).toContain('/aeo-geo/m/')
    delete process.env.AEO_MONITOR_ENABLED
    expect(sitemap().map((s) => s.url.replace(/^https?:\/\/[^/]+/, ''))).toEqual(['/aeo-geo'])
    process.env.AEO_MONITOR_ENABLED = '1'
    expect(sitemap().map((s) => s.url.replace(/^https?:\/\/[^/]+/, ''))).toEqual(['/aeo-geo', '/aeo-geo/monitor'])
  })
})
