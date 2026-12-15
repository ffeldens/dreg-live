'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Dashboard, MonitorDashboard } from '@/lib/aeo/premium/dashboard'

type Scope = 'all' | 'salesclub' | 'vejaia'
type Data = Dashboard & {
  anthropicAdminKeyConfigured: boolean
  monitor?: MonitorDashboard | null
  scope?: Scope
  byBrand?: Record<'salesclub' | 'vejaia', { jobs: number; done: number }>
}
const SCOPES: { id: Scope; label: string }[] = [
  { id: 'all', label: 'Todas as marcas' },
  { id: 'salesclub', label: 'Sales Club' },
  { id: 'vejaia', label: 'Veja-IA' },
]
interface Health {
  ok: boolean
  engines: { engine: string; model: string; configured: boolean; ok: boolean; ms?: number; error?: string }[]
  stripeConfigured: boolean
}

const KEY = 'aeo-admin-token'
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const usd = (v: number, d = 2) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })}`
const dt = (s: string) => new Date(s).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const STATUS: Record<string, string> = { done: 'Concluído', failed: 'Falhou', processing: 'Processando', paid: 'Pago, na fila', pending_payment: 'Aguardando pagamento' }
const ORIGIN: Record<string, string> = { stripe: 'Stripe', stripe_test: 'Teste (Stripe modo teste)', courtesy: 'Cortesia', unregistered: 'Origem não registrada', monitor: 'Monitor', mixed: 'Misto' }
const PROVIDERS: { id: string; label: string; href: string }[] = [
  { id: 'openai', label: 'OpenAI (ChatGPT)', href: 'https://platform.openai.com/usage' },
  { id: 'anthropic', label: 'Anthropic (Claude)', href: 'https://platform.claude.com' },
  { id: 'perplexity', label: 'Perplexity', href: 'https://console.perplexity.ai' },
  { id: 'gemini', label: 'Google (Gemini)', href: 'https://aistudio.google.com' },
]

function Card({ title, children, note }: { title: string; children: React.ReactNode; note?: string }) {
  return (
    <section className="rounded-card border border-ink-line bg-ink-card p-5">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-paper">{title}</h2>
      {children}
      {note && <p className="mt-3 text-xs text-mute">{note}</p>}
    </section>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-xs text-mute">{label}</div>
      <div className="text-xl font-bold text-paper">{value}</div>
      {sub && <div className="text-xs text-mute">{sub}</div>}
    </div>
  )
}

/** Barras simples em SVG: uma por dia, altura proporcional ao maior valor. */
function Bars({ points, fmt }: { points: { date: string; v: number }[]; fmt: (v: number) => string }) {
  const max = Math.max(...points.map((p) => p.v), 0)
  const w = 600
  const h = 80
  const bw = w / points.length
  return (
    <svg viewBox={`0 0 ${w} ${h + 14}`} className="w-full" role="img" aria-label="Série dos últimos 30 dias">
      {points.map((p, i) => {
        const bh = max > 0 ? Math.max(p.v > 0 ? 2 : 0, (p.v / max) * h) : 0
        return (
          <g key={p.date}>
            <rect x={i * bw + 1} y={h - bh} width={bw - 2} height={bh} rx={1.5} fill="#FA0100" opacity={p.v > 0 ? 0.9 : 0.2}>
              <title>{`${p.date.slice(8)}/${p.date.slice(5, 7)}: ${fmt(p.v)}`}</title>
            </rect>
          </g>
        )
      })}
      <line x1={0} x2={w} y1={h + 0.5} y2={h + 0.5} stroke="#1F2124" />
      <text x={0} y={h + 12} fontSize={9} fill="#8a9097">{`${points[0]!.date.slice(8)}/${points[0]!.date.slice(5, 7)}`}</text>
      <text x={w} y={h + 12} fontSize={9} fill="#8a9097" textAnchor="end">{`${points.at(-1)!.date.slice(8)}/${points.at(-1)!.date.slice(5, 7)}`}</text>
      <text x={w} y={9} fontSize={9} fill="#8a9097" textAnchor="end">{`pico ${fmt(max)}`}</text>
    </svg>
  )
}

export function AeoAdminDashboard() {
  const [token, setToken] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [data, setData] = useState<Data | null>(null)
  const [health, setHealth] = useState<Health | null>(null)
  const [busy, setBusy] = useState(false)
  const [healthBusy, setHealthBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scope, setScope] = useState<Scope>('all')

  const api = useCallback(async (t: string, query: string) => {
    const res = await fetch(`/api/aeo-premium/admin?${query}`, { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store' })
    if (res.status === 401) throw new Error('unauthorized')
    if (!res.ok) throw new Error(`Erro ${res.status}`)
    return res.json()
  }, [])

  const load = useCallback(
    async (t: string, sc: Scope = 'all') => {
      setBusy(true)
      setError(null)
      try {
        setData(await api(t, `dashboard=1&brand=${sc}`))
        setScope(sc)
        setToken(t)
        sessionStorage.setItem(KEY, t)
      } catch (e) {
        if (e instanceof Error && e.message === 'unauthorized') {
          sessionStorage.removeItem(KEY)
          setToken(null)
          setData(null)
          setError('Token inválido.')
        } else setError(e instanceof Error ? e.message : 'Falha ao carregar.')
      } finally {
        setBusy(false)
      }
    },
    [api],
  )

  useEffect(() => {
    const t = sessionStorage.getItem(KEY)
    if (t) void load(t)
  }, [load])

  async function runHealth() {
    if (!token) return
    setHealthBusy(true)
    try {
      setHealth(await api(token, 'health=1'))
    } catch {
      setError('Falha no teste dos motores.')
    } finally {
      setHealthBusy(false)
    }
  }

  function logout() {
    sessionStorage.removeItem(KEY)
    setToken(null)
    setData(null)
    setHealth(null)
  }

  if (!token || !data) {
    return (
      <div className="container-form flex min-h-[100dvh] flex-col justify-center py-8">
        <h1 className="mb-2 text-2xl font-bold text-paper">Operação AEO/GEO</h1>
        <p className="mb-4 text-sm text-mute">Informe o token de administração. Ele fica só nesta aba do navegador.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (input.trim()) void load(input.trim())
          }}
        >
          <label className="field-label" htmlFor="tok">Token</label>
          <input id="tok" type="password" autoComplete="off" className="field-input mb-3" value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy || !input.trim()}>{busy ? 'Entrando...' : 'Entrar'}</button>
          {error && <p className="mt-3 text-sm text-brand-vivid" role="alert">{error}</p>}
        </form>
      </div>
    )
  }

  const t = data.totals
  const st = t.byStatus
  const fr = data.free

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-5 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-paper">Operação AEO/GEO premium</h1>
          <p className="text-xs text-mute">Atualizado em {dt(data.generatedAt)}. Datas no horário de Brasília.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary !px-4 !py-2" onClick={() => void load(token, scope)} disabled={busy}>{busy ? 'Atualizando...' : 'Atualizar'}</button>
          <button className="btn-secondary !px-4 !py-2" onClick={logout}>Sair</button>
        </div>
      </header>
      {error && <p className="text-sm text-brand-vivid" role="alert">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Marca">
        {SCOPES.map((o) => (
          <button key={o.id} className={scope === o.id ? 'btn-primary !px-3 !py-1.5' : 'btn-secondary !px-3 !py-1.5'} onClick={() => void load(token, o.id)} disabled={busy} aria-pressed={scope === o.id}>
            {o.label}
          </button>
        ))}
        <span className="text-xs text-mute">
          Mostrando: <b className="text-paper">{SCOPES.find((o) => o.id === scope)!.label}</b>
          {data.byBrand && ` · pedidos: Sales Club ${data.byBrand.salesclub.jobs} (${data.byBrand.salesclub.done} concluídos), Veja-IA ${data.byBrand.vejaia.jobs} (${data.byBrand.vejaia.done} concluídos)`}
        </span>
      </div>

      <Card title="Pedidos e receita" note="Receita Stripe = só jobs ativados pelo webhook do Stripe. Cortesias (código de preço 0, liberação manual pelo admin) não são receita. Margem = receita Stripe menos o custo de API de todos os jobs (inclui cortesias e falhos); não desconta taxas do Stripe nem impostos.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Relatórios gerados" value={String(t.reportsGenerated)} sub={`${t.jobs} pedidos no total`} />
          <Stat label="Receita Stripe" value={brl(t.revenue.stripeCents / 100)} sub={`${t.revenue.stripeJobs} pago(s) via Stripe`} />
          <Stat label="Custo de API" value={brl(t.cost.brl)} sub={usd(t.cost.usd)} />
          <Stat label="Margem estimada" value={brl(t.estimatedMarginBrl)} />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-mute">
          {(['done', 'processing', 'paid', 'pending_payment', 'failed'] as const).map((k) => (
            <span key={k}>{STATUS[k]}: <b className="text-paper">{st[k] ?? 0}</b></span>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-ink-line p-3 text-sm">
            <b className="text-paper">Cortesias e testes internos</b>
            <p className="text-xs text-mute">{t.revenue.courtesy.jobs} job(s). Valor de tabela: {brl(t.revenue.courtesy.tableCents / 100)} (não é receita)</p>
            <p className="text-xs text-mute">Custo das cortesias: {brl(t.revenue.courtesy.costBrl)} ({usd(t.revenue.courtesy.costUsd)})</p>
          </div>
          <div className="rounded-lg border border-ink-line p-3 text-sm">
            <b className="text-paper">Teste (Stripe modo teste)</b>
            <p className="text-xs text-mute">{t.revenue.stripeTest.jobs} job(s). Cobrado no modo teste: {brl(t.revenue.stripeTest.cents / 100)} (não é receita)</p>
            <p className="text-xs text-mute">Custo: {brl(t.revenue.stripeTest.costBrl)} ({usd(t.revenue.stripeTest.costUsd)})</p>
          </div>
          <div className="rounded-lg border border-ink-line p-3 text-sm">
            <b className="text-paper">Origem não registrada</b>
            <p className="text-xs text-mute">{t.revenue.unregistered.jobs} job(s) pago(s) sem registro do meio de pagamento. Valor de tabela: {brl(t.revenue.unregistered.tableCents / 100)} (fora da receita)</p>
          </div>
        </div>
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-xs text-mute"><tr><th className="py-1">Canal / código</th><th>Origem</th><th>Pagos</th><th className="text-right">Receita Stripe</th></tr></thead>
          <tbody>
            {t.revenue.byCode.length === 0 && <tr><td colSpan={4} className="py-2 text-mute">Nenhum pedido pago ainda.</td></tr>}
            {t.revenue.byCode.map((c) => (
              <tr key={c.code} className="border-t border-ink-line"><td className="py-1.5 text-paper">{c.code === 'cheio' ? 'Preço cheio' : c.code}</td><td>{ORIGIN[c.origin]}</td><td>{c.jobs}</td><td className="text-right">{brl(c.cents / 100)}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Monitor AEO/GEO (assinatura mensal)" note="MRR = assinaturas ativas x valor mensal. Assinatura com pagamento pendente não conta e não é re-medida até regularizar. Margem = MRR menos o custo de API das rodadas do Monitor nos últimos 30 dias (aproximação).">
        {!data.monitor ? (
          <p className="text-sm text-mute">Sem dados do Monitor. Rode a migration 0008 (aeo_monitor_subscriptions) no SQL Editor do Supabase.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <Stat label="Assinantes ativos" value={String(data.monitor.active)} sub={data.monitor.pastDue ? `${data.monitor.pastDue} com pagamento pendente` : undefined} />
              <Stat label="MRR" value={brl(data.monitor.mrrCents / 100)} />
              <Stat label="Custo de API (30 dias)" value={brl(data.monitor.cost30Brl)} sub={usd(data.monitor.cost30Usd)} />
              <Stat label="Margem aprox." value={brl(data.monitor.marginBrl)} />
              <Stat label="Cancelados" value={String(data.monitor.canceled)} />
            </div>
            <h3 className="mb-1 mt-4 text-xs font-bold uppercase text-mute">Próximas re-medições</h3>
            {data.monitor.upcoming.length === 0 ? (
              <p className="text-sm text-mute">Nenhuma assinatura ativa.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="text-mute"><tr><th className="py-1">Quando</th><th>Empresa</th><th>Site</th><th>E-mail</th></tr></thead>
                <tbody>
                  {data.monitor.upcoming.map((u) => (
                    <tr key={u.id} className="border-t border-ink-line">
                      <td className="py-1.5 pr-2 whitespace-nowrap">{dt(u.nextRunAt)}{u.scheduledEnd ? ' (cancelamento agendado)' : ''}</td>
                      <td className="pr-2">{u.company}</td><td className="pr-2">{u.site}</td><td>{u.email}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {data.monitor.pastDueList.length > 0 && (
              <p className="mt-3 text-xs text-brand-vivid">Pagamento pendente: {data.monitor.pastDueList.map((p) => `${p.company} (${p.email})`).join('; ')}</p>
            )}
            {data.monitor.canceledList.length > 0 && (
              <>
                <h3 className="mb-1 mt-4 text-xs font-bold uppercase text-mute">Cancelados</h3>
                <table className="w-full text-left text-xs">
                  <thead className="text-mute"><tr><th className="py-1">Cancelou em</th><th>Empresa</th><th>E-mail</th></tr></thead>
                  <tbody>
                    {data.monitor.canceledList.map((c) => (
                      <tr key={c.id} className="border-t border-ink-line"><td className="py-1.5 pr-2 whitespace-nowrap">{c.canceledAt ? dt(c.canceledAt) : 'n/d'}</td><td className="pr-2">{c.company}</td><td>{c.email}</td></tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        )}
      </Card>

      <Card title="Custo por relatório (concluídos)">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Custo médio" value={brl(t.cost.avgPerReportBrl)} sub={usd(t.cost.avgPerReportUsd, 3)} />
          <Stat label="Custo máximo" value={brl(t.cost.maxPerReportBrl)} sub={usd(t.cost.maxPerReportUsd, 3)} />
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Relatórios por dia (30 dias)">
          <Bars points={data.series.reportsPerDay.map((d) => ({ date: d.date, v: d.count }))} fmt={(v) => String(v)} />
        </Card>
        <Card title="Custo de API por dia (30 dias)">
          <Bars points={data.series.costPerDay.map((d) => ({ date: d.date, v: d.brl }))} fmt={(v) => brl(v)} />
        </Card>
      </div>

      <Card title="Falhas e jobs presos" note="Preso = processando sem atualização há mais de 10 minutos.">
        <p className="mb-2 text-sm text-mute">Falhos no total: <b className="text-paper">{data.failures.failed}</b> · Presos agora: <b className="text-paper">{data.failures.stuck.length}</b></p>
        {data.failures.stuck.map((s) => (
          <p key={s.id} className="text-sm text-brand-vivid">Preso: {s.site} na etapa {s.stage}, {s.attempts} tentativa(s), parado desde {dt(s.updatedAt)}</p>
        ))}
        {data.failures.items.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-mute"><tr><th className="py-1">Data</th><th>Site</th><th>Etapa</th><th>Tent.</th><th>Erro</th></tr></thead>
              <tbody>
                {data.failures.items.map((f) => (
                  <tr key={f.id} className="border-t border-ink-line align-top"><td className="py-1.5 pr-2 whitespace-nowrap">{dt(f.at)}</td><td className="pr-2">{f.site}</td><td className="pr-2">{f.stage}</td><td className="pr-2">{f.attempts}</td><td className="text-mute">{f.error ?? ''}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Últimos 20 pedidos">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-mute"><tr><th className="py-1">Data</th><th>Site</th><th>Status</th><th>Tier</th><th>Custo</th><th>Tokens (in/out)</th><th>Código</th><th>Relatório</th></tr></thead>
            <tbody>
              {data.latest.map((j) => (
                <tr key={j.id} className="border-t border-ink-line">
                  <td className="py-1.5 pr-2 whitespace-nowrap">{dt(j.createdAt)}</td>
                  <td className="pr-2">{j.site}</td>
                  <td className="pr-2">{STATUS[j.status] ?? j.status}</td>
                  <td className="pr-2">{j.tier === 'robust' ? 'robusto' : 'econômico'}</td>
                  <td className="pr-2 whitespace-nowrap">{brl(j.costBrl)}</td>
                  <td className="pr-2 whitespace-nowrap">{j.tokensIn.toLocaleString('pt-BR')} / {j.tokensOut.toLocaleString('pt-BR')}</td>
                  <td className="pr-2">{j.promo ?? ''}</td>
                  <td>{j.reportPath ? <a className="text-teal underline" href={j.reportPath} target="_blank" rel="noreferrer noopener">abrir</a> : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Uso do free (teaser)" note={`Estimativa: ${usd(fr.teaserUsdPerReport, 4)} por teaser x leads. O custo real do teaser só existe no log da Vercel ("[aeo-geo] teaser").`}>
        <div className="mb-3 grid grid-cols-3 gap-4">
          <Stat label="Leads em 30 dias" value={String(fr.leads30)} />
          <Stat label="Leads no total" value={String(fr.leadsTotal)} />
          <Stat label="Custo estimado (30 dias)" value={usd(fr.estimatedTeaserUsd30, 3)} sub="estimativa" />
        </div>
        <Bars points={fr.leadsPerDay.map((d) => ({ date: d.date, v: d.count }))} fmt={(v) => String(v)} />
      </Card>

      <Card
        title="Saúde e consumo das APIs"
        note="Os provedores não expõem saldo para keys comuns de API. O consumo abaixo é o medido por nós (tokens x tabela de preços), em todos os jobs. O saldo real está no console de cada provedor."
      >
        <div className="mb-3 flex items-center gap-3">
          <button className="btn-secondary !px-4 !py-2" onClick={() => void runHealth()} disabled={healthBusy}>{healthBusy ? 'Testando...' : 'Testar os 4 motores'}</button>
          <span className="text-xs text-mute">Faz uma chamada mínima em cada motor (centavos).</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {PROVIDERS.map((p) => {
            const engineId = { openai: 'chatgpt', anthropic: 'claude', perplexity: 'perplexity', gemini: 'gemini' }[p.id]
            const h = health?.engines.find((e) => e.engine === engineId)
            const u = (data.providers as Record<string, { usd: number; requests: number; inTok: number; outTok: number } | undefined>)[p.id]
            return (
              <div key={p.id} className="rounded-lg border border-ink-line p-3 text-sm">
                <div className="flex items-center justify-between">
                  <b className="text-paper">{p.label}</b>
                  {h && <span className={h.ok ? 'text-teal' : 'text-brand-vivid'}>{!h.configured ? 'sem key' : h.ok ? `ok, ${h.ms} ms` : 'erro'}</span>}
                </div>
                {h && !h.ok && h.error && <p className="mt-1 text-xs text-brand-vivid">{h.error}</p>}
                <p className="mt-1 text-xs text-mute">
                  Consumo medido: {usd(u?.usd ?? 0, 3)} · {(u?.requests ?? 0).toLocaleString('pt-BR')} chamadas · {((u?.inTok ?? 0) + (u?.outTok ?? 0)).toLocaleString('pt-BR')} tokens
                </p>
                <a className="mt-1 inline-block text-xs text-teal underline" href={p.href} target="_blank" rel="noreferrer noopener">Saldo no console do provedor</a>
              </div>
            )
          })}
        </div>
        {(() => {
          const i = (data.providers as Record<string, { usd: number; requests: number } | undefined>).internal
          return i ? (
            <p className="mt-3 text-xs text-mute">
              Etapas internas (extração, perguntas, plano, visão das marcas): {usd(i.usd, 3)} em {i.requests.toLocaleString('pt-BR')} chamadas. Rodam no primeiro provedor disponível (padrão Anthropic), por isso não entram nas linhas acima.
            </p>
          ) : null
        })()}
        <p className="mt-2 text-xs text-mute">
          Stripe: {health ? (health.stripeConfigured ? 'configurado' : 'sem key') : 'rode o teste para ver'}. Admin API da Anthropic (uso e custo): {data.anthropicAdminKeyConfigured ? 'ANTHROPIC_ADMIN_KEY presente, integração ainda não ligada' : 'ANTHROPIC_ADMIN_KEY não configurada (opcional)'}.
        </p>
      </Card>
    </div>
  )
}
