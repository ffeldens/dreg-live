'use client'

import { useEffect, useState } from 'react'
import { CASOS, type Caso, type Linha } from '@/lib/aeo/lp/exemplo'

const h2 = 'mb-4 text-2xl text-paper-pure'
const card = 'rounded-xl border border-ink-line bg-ink-card'

/** Barra de presenca: a ancora em destaque, os concorrentes em tom neutro. */
function Barra({ r, anchor }: { r: Linha; anchor: boolean }) {
  return (
    <div>
      <div className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
        <span className={anchor ? 'font-semibold text-paper-pure' : 'text-paper/90'}>{r.label}</span>
        <span className="text-paper-pure">{r.mentioned} de {r.total} ({r.pct}%)</span>
      </div>
      <div className="h-3 w-full rounded-full bg-ink-line"><div className={`h-full rounded-full ${anchor ? 'bg-brand-vivid' : 'bg-mute'}`} style={{ width: `${Math.max(r.pct, 1)}%` }} /></div>
    </div>
  )
}

function Painel({ c }: { c: Caso }) {
  const shorts = c.overall.map((o) => o.short)
  return (
    <div>
      <div className="pb-2 pt-6">
        <p className="mb-3 inline-block rounded-full border border-brand-vivid/50 bg-brand/15 px-3 py-1 text-sm font-semibold text-paper-pure">{c.label}</p>
        <h2 className="mb-3 text-2xl leading-tight text-paper-pure sm:text-3xl">{c.headline}</h2>
        <p className="max-w-3xl text-base text-paper/90">{c.intro}</p>
        <p className="mt-2 text-sm text-paper/70">Gerado em {c.generatedAt}.</p>
      </div>

      {/* Placar */}
      <section className="py-6">
        <h3 className={h2}>Placar de presença nas IAs</h3>
        <ul className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {c.kpis.map((s) => (
            <li key={s.l} className={`${card} p-4`}>
              <p className="vj-display text-3xl text-paper-pure sm:text-4xl">{s.n}</p>
              <p className="mt-1 text-sm text-paper/80">{s.l}</p>
            </li>
          ))}
        </ul>
        <div className={`${card} p-5`}>
          <p className="mb-3 text-sm text-paper/80">Citações em {c.totalAnswers} respostas</p>
          <div className="flex flex-col gap-4">{c.overall.map((r, i) => <Barra key={r.label} r={r} anchor={i === 0} />)}</div>
        </div>

        <div className={`${card} mt-4 p-5`}>
          <p className="mb-3 text-sm text-paper/80">Presença por IA (respostas que citam a marca, de {c.perEngine[0]?.rows[0]?.total} por IA)</p>
          <div className="grid gap-x-2 gap-y-2 text-sm" style={{ gridTemplateColumns: `minmax(2.5rem,auto) repeat(${c.perEngine.length}, minmax(0,1fr))` }}>
            <span />
            {c.perEngine.map((p) => <span key={p.engine} className="min-w-0 text-center text-[10px] font-semibold leading-tight text-paper/80 sm:text-sm">{p.engine}</span>)}
            {c.overall.map((o, i) => (
              <div key={o.short} className="contents">
                <span className={`pr-1 ${i === 0 ? 'font-semibold text-paper-pure' : 'text-paper/85'}`}>{o.short}</span>
                {c.perEngine.map((p) => {
                  return (
                    <span key={p.engine} className={`rounded-md py-1 text-center ${i === 0 ? 'bg-brand/25 text-paper-pure' : 'bg-ink-line/60 text-paper/90'}`}>{p.rows[i]?.pct ?? 0}%</span>
                  )
                })}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-paper/70">{shorts[0]} é a marca do relatório; as demais são os concorrentes anonimizados.</p>
        </div>

        {c.position && (
          <div className={`${card} mt-4 p-5`}>
            <p className="mb-1 text-sm text-paper/80">Posição quando a marca aparece na resposta</p>
            <p className="mb-3 text-sm text-paper/70">Percentual das vezes em que ficou em 1º e em 2º lugar na lista.</p>
            <ul className="flex flex-col gap-2">
              {c.position.map((p, i) => (
                <li key={p.label} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-ink-line pt-2 text-sm first:border-t-0 first:pt-0">
                  <span className={i === 0 ? 'font-semibold text-paper-pure' : 'text-paper/90'}>{p.label}</span>
                  <span className="text-paper/85">1º em <b className="text-paper-pure">{p.first}%</b>, 2º em <b className="text-paper-pure">{p.second}%</b> (posição média {String(p.avgRank).replace('.', ',')})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Resumo do decisor */}
      <section className="py-6">
        <h3 className={h2}>Resumo para o decisor</h3>
        <ol className="flex max-w-3xl flex-col gap-3">
          {c.summary.map((t, i) => (
            <li key={i} className="flex gap-3 text-base text-paper/90">
              <span className="vj-display mt-0.5 w-6 shrink-0 text-xl text-brand-vivid">{i + 1}</span><span>{t}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Achados */}
      <section className="py-6">
        <h3 className={h2}>Os achados que mais importam</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {c.findings.map((f) => (
            <div key={f.title} className={`${card} p-5`}>
              <p className="mb-1 text-base font-bold text-paper-pure">{f.title}</p>
              <p className="text-sm text-paper/85">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Perguntas por etapa */}
      <section className="py-6">
        <h3 className={h2}>Pergunta por pergunta</h3>
        <p className="mb-4 max-w-3xl text-base text-paper/90">As {c.questions} perguntas que um comprador faz, da descoberta à decisão, e em quantas das {c.engineOf} IAs cada marca foi citada.</p>
        <div className="flex flex-col gap-2">
          {c.stages.map((s) => (
            <details key={s.id} className={`${card} p-4`}>
              <summary className="cursor-pointer text-base font-bold text-paper-pure">{s.id} <span className="text-sm font-normal text-paper/75">({s.qs.length} perguntas). {s.note}</span></summary>
              <ul className="mt-3 flex flex-col gap-3">
                {s.qs.map((q) => (
                  <li key={q.text} className="border-t border-ink-line pt-2 text-sm text-paper/85">
                    <p>{q.text}</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-paper/75">
                      {q.hits.map((h, i) => (
                        <span key={shorts[i]} className={i === 0 ? 'font-semibold text-paper-pure' : ''}>{shorts[i]} {h} de {c.engineOf}</span>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      {/* O que as IAs dizem (so quando o relatorio tem a leitura da marca) */}
      {c.brandView && (
        <section className="py-6">
          <h3 className={h2}>O que as IAs dizem sobre a marca</h3>
          <p className="mb-4 max-w-3xl text-base text-paper/90">Perguntas diretas sobre a MudAção, uma IA por vez.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {c.brandView.map((v) => (
              <div key={v.engine} className={`${card} p-4`}>
                <p className="mb-1 flex items-center justify-between gap-2 text-base font-bold text-paper-pure">{v.engine}
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${v.knows ? 'bg-teal/20 text-teal' : 'border border-mute/40 text-paper/80'}`}>{v.knows ? 'Conhece a marca' : 'Não conhece'}</span>
                </p>
                <p className="text-sm text-paper/80">{v.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Trilhas */}
      <section className="py-6">
        <h3 className={h2}>Plano de ação em duas trilhas</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {([['Trilha técnica', 'Para o time de site ou de TI.', c.plans.tech], ['Trilha de conteúdo', 'Para marketing e vendas.', c.plans.content]] as const).map(([t, d, items]) => (
            <div key={t} className={`${card} p-5`}>
              <p className="vj-display text-lg text-paper-pure">{t}</p>
              <p className="mb-3 text-sm text-paper/75">{d}</p>
              {items.length === 0 && c.plans.techNote && <p className="text-sm text-paper/85">{c.plans.techNote}</p>}
              <div className="flex flex-col gap-4">
                {items.map((a) => (
                  <div key={a.title}>
                    <p className="mb-1 text-base font-bold text-paper-pure">{a.title} <span className="ml-1 inline-block rounded-full bg-brand px-2 py-0.5 text-xs font-semibold">Prioridade {a.priority.toLowerCase()}</span></p>
                    <p className="mb-1 text-sm text-paper/80"><b className="text-paper-pure">Por quê:</b> {a.why}</p>
                    <p className="text-sm text-paper/80"><b className="text-paper-pure">Como:</b> {a.how}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

/** Seletor dos 3 mercados. Todos os paineis vem no HTML (so o ativo fica visivel); a troca e local, sem recarregar. */
export function ExemploCasos() {
  const [ativo, setAtivo] = useState<Caso['id']>(CASOS[0]!.id)

  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.replace('#', '')
      const c = CASOS.find((x) => x.id === h)
      if (c) setAtivo(c.id)
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [])

  const escolher = (id: Caso['id']) => {
    setAtivo(id)
    window.history.replaceState(null, '', `#${id}`)
  }

  return (
    <div>
      <div role="tablist" aria-label="Escolha o mercado do relatório de exemplo" className="grid grid-cols-3 gap-2 sm:gap-3">
        {CASOS.map((c) => {
          const on = c.id === ativo
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              id={`tab-${c.id}`}
              aria-selected={on}
              aria-controls={`painel-${c.id}`}
              onClick={() => escolher(c.id)}
              className={`min-h-[64px] min-w-0 rounded-xl border px-2 py-3 text-center transition-colors sm:px-4 ${on ? 'border-brand-vivid bg-brand/25 text-paper-pure' : 'border-ink-line bg-ink-card text-paper/85 hover:border-brand-vivid/50'}`}
            >
              <span className="block text-sm font-bold leading-tight sm:text-base">{c.tab}</span>
              <span className={`mt-1 block text-xs leading-tight sm:text-sm ${on ? 'text-paper/90' : 'text-paper/70'}`}>{c.tagline}</span>
            </button>
          )
        })}
      </div>
      {CASOS.map((c) => (
        <div key={c.id} role="tabpanel" id={`painel-${c.id}`} aria-labelledby={`tab-${c.id}`} hidden={c.id !== ativo}>
          <Painel c={c} />
        </div>
      ))}
    </div>
  )
}
