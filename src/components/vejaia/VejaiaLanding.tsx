import { getBrand } from '@/lib/aeo/brand'
import { CHECKS, faq, STEPS } from '@/lib/aeo/lp/content'
import { firstSentence, GUARANTEE, planPrices, premiumAnchor, PREMIUM_HIGHLIGHTS, PREMIUM_MORE } from '@/lib/aeo/lp/vejaia'
import { monitorPrice } from '@/lib/aeo/monitor/content'
import { LeadForm } from './LeadForm'
import { MobileCtaBar } from './MobileCtaBar'
import { Partners } from './Partners'
import { SiteHeader } from './SiteHeader'
import { BrandFooter } from '@/components/aeo/BrandFooter'

const wide = 'mx-auto w-full max-w-5xl px-5'
const h2 = 'mb-4 text-2xl text-paper-pure sm:text-3xl'
const small = 'text-sm text-paper/75'

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-brand-vivid" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  )
}

/** Cartao "previa do relatorio": exemplo ilustrativo (nao e dado de cliente). O relatorio real fica em /exemplo. */
function ReportPreview() {
  const rows = [
    { label: 'Seu site', v: 42, bar: 'bg-brand-vivid' },
    { label: 'Concorrente', v: 68, bar: 'bg-teal' },
  ]
  return (
    <div className="rounded-2xl border border-mute/25 bg-ink-card p-5 shadow-[0_0_60px_rgba(99,56,223,0.25)] sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="vj-display text-base text-paper-pure">Nota de prontidão para IAs</p>
        <span className="rounded-full border border-mute/30 px-3 py-1 text-xs text-paper/80">Exemplo ilustrativo</span>
      </div>
      <div className="flex flex-col gap-4">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="mb-1 flex items-baseline justify-between text-sm">
              <span className="text-paper/90">{r.label}</span>
              <span className="vj-display text-xl text-paper-pure">{r.v}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-ink-line"><div className={`h-full rounded-full ${r.bar}`} style={{ width: `${r.v}%` }} /></div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-paper/70">De 0 a 100, com o que falta e o que priorizar, em linguagem de negócio.</p>
    </div>
  )
}

export function VejaiaLanding({ premium, monitor }: { premium: boolean; monitor: boolean }) {
  const b = getBrand()
  const prices = planPrices()
  const anchor = premiumAnchor()
  const mPrice = monitorPrice()
  const stats = [
    { n: '4', l: 'IAs consultadas: ChatGPT, Perplexity, Claude e Gemini', on: premium },
    { n: '~22', l: 'perguntas de comprador no relatório completo', on: premium },
    { n: '0 a 100', l: 'nota técnica do seu site, grátis', on: true },
    { n: '30 min', l: 'para receber o relatório completo', on: premium },
  ].filter((s) => s.on)

  return (
    <main className="pb-16 md:pb-0">
      <SiteHeader cta={{ label: 'Teste grátis', href: '/#teste' }} showMonitor={monitor} />

      {/* Heroi: promessa + formulario curto (etapa 1) acima da dobra */}
      <section className={`${wide} grid items-start gap-8 pb-10 pt-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:pt-14`}>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-brand-vivid">{b.name} · uma solução MudAção + Sales Club</p>
          <h1 className="mb-4 text-3xl leading-tight text-paper-pure sm:text-4xl lg:text-[2.6rem]">
            Seu cliente pergunta ao ChatGPT quem resolve o problema dele. A sua empresa aparece?
          </h1>
          <p className="mb-5 text-lg text-paper/90">Receba por e-mail uma nota de 0 a 100 do seu site para as IAs, comparada à de um concorrente.</p>
          <ul className="mb-6 flex flex-col gap-2 text-sm text-paper/90 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {['Grátis', 'Sem cartão', 'Resultado no seu e-mail em minutos'].map((t) => (
              <li key={t} className="flex items-center gap-2"><Check />{t}</li>
            ))}
          </ul>
          <Partners className="hidden lg:flex" />
        </div>
        <div>
          <LeadForm premium={premium} />
          <p className={`mt-3 ${small}`}>A nota é uma avaliação técnica preliminar de prontidão do site. Ela não mede a posição da sua empresa nas respostas das IAs.</p>
          <Partners className="mt-6 lg:hidden" />
        </div>
      </section>

      {/* Previa do produto + numeros */}
      <section className={`${wide} py-8`}>
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
          <ReportPreview />
          <div>
            <h2 className={h2}>Veja o que você recebe</h2>
            <p className="mb-4 text-base text-paper/90">Uma nota para o seu site e outra para o concorrente, o que está bom, o que falta e o que fazer primeiro. Sem jargão.</p>
            <a className="btn-secondary min-h-[44px] border-brand-vivid" href="/exemplo">Ver um relatório de exemplo</a>
          </div>
        </div>
        <ul className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <li key={s.n} className="rounded-xl border border-ink-line bg-ink-card p-4">
              <p className="vj-display text-3xl text-paper-pure sm:text-4xl">{s.n}</p>
              <p className="mt-1 text-sm text-paper/80">{s.l}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Problema curto */}
      <section className={`${wide} py-8`}>
        <div className="max-w-3xl">
          <h2 className={h2}>Meu site não aparece nas IAs. E agora?</h2>
          <div className="flex flex-col gap-3 text-base leading-relaxed text-paper/90">
            <p>Uma parte crescente dos compradores já pergunta direto ao ChatGPT, ao Gemini, ao Perplexity ou ao Claude: &quot;qual a melhor consultoria para estruturar meu time comercial?&quot;. A IA responde com poucas empresas. Quem não está na resposta, nem entra na comparação.</p>
            <p>Muita empresa boa tem um site que as IAs não conseguem ler direito, bloqueia os robôs sem querer ou não explica com clareza o que faz. O primeiro passo é saber onde você está.</p>
          </div>
          <details className="mt-4 rounded-lg border border-ink-line bg-ink-card p-4">
            <summary className="cursor-pointer py-1 text-sm font-bold text-paper-pure">Entenda as siglas AEO e GEO</summary>
            <ul className="mt-2 flex flex-col gap-2 text-sm text-paper/85">
              <li><b className="text-paper-pure">AEO (Answer Engine Optimization):</b> preparar o seu site para ser usado como resposta por buscadores e assistentes que respondem perguntas, em vez de só listar links.</li>
              <li><b className="text-paper-pure">GEO (Generative Engine Optimization):</b> preparar o seu conteúdo para ser lido, entendido e citado por IAs generativas, como ChatGPT, Gemini, Claude e Perplexity.</li>
            </ul>
          </details>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className={`${wide} scroll-mt-20 py-8`}>
        <h2 className={h2}>Como funciona o diagnóstico gratuito</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="rounded-xl border border-ink-line bg-ink-card p-5">
              <span className="vj-display mb-2 block text-3xl text-brand-vivid">{i + 1}</span>
              <p className="mb-1 text-base font-bold text-paper-pure">{s.t}</p>
              <p className="text-sm text-paper/80">{s.d}</p>
            </li>
          ))}
        </ol>
        <a className="btn-primary mt-6 min-h-[48px] text-base" href="#teste">Fazer o teste grátis</a>
      </section>

      {/* O que o teste verifica */}
      <section className={`${wide} py-8`}>
        <h2 className={h2}>O que o diagnóstico verifica no seu site</h2>
        <p className="mb-5 max-w-3xl text-base text-paper/90">Cada item influencia se uma IA consegue encontrar, entender e citar a sua empresa.</p>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map((c) => (
            <details key={c.t} className="group rounded-xl border border-ink-line bg-ink-card p-4">
              <summary className="cursor-pointer list-none">
                <span className="block text-base font-bold text-paper-pure">{c.t}</span>
                <span className="mt-1 block text-sm text-paper/80">{firstSentence(c.d)}</span>
                <span className="mt-2 block text-sm text-brand-vivid group-open:hidden">Saiba mais</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{c.d}</p>
            </details>
          ))}
        </div>
        <p className="mt-5 max-w-3xl text-sm text-paper/80"><b className="text-paper-pure">Importante:</b> a nota de 0 a 100 é uma avaliação técnica preliminar de prontidão. Ela mede o quanto o seu site está preparado, não a posição que ele ocupa nas respostas das IAs. Para medir a presença real da marca, existe o relatório completo.</p>
      </section>

      {/* Planos lado a lado */}
      {(premium || monitor) && (
        <section id="planos" className={`${wide} scroll-mt-20 py-8`}>
          <h2 className={h2}>Do teste grátis ao acompanhamento mensal</h2>
          <p className="mb-6 max-w-3xl text-base text-paper/90">Comece pelo teste. Se quiser ver o que as IAs realmente respondem, peça o relatório completo. Se quiser acompanhar a evolução, assine o Monitor.</p>
          <div className={`grid items-stretch gap-4 ${premium && monitor ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
            <PlanCard name="Teste grátis" price="R$ 0" note="sem cartão" cta={{ label: 'Fazer o teste grátis', href: '#teste' }}>
              <PlanItem>Nota técnica de 0 a 100 do seu site</PlanItem>
              <PlanItem>Comparação com um concorrente</PlanItem>
              <PlanItem>Resumo executivo por e-mail, em minutos</PlanItem>
            </PlanCard>

            {premium && (
              <PlanCard
                name="Relatório completo" tag="Comece por aqui" highlight
                price={anchor ? anchor.promo : prices.premium}
                strike={anchor ? anchor.full : undefined}
                note="pagamento único"
                sub={anchor ? `Com o código ${anchor.code}. Sem o código: ${anchor.full}.` : undefined}
                cta={{ label: 'Quero o Relatório de Visibilidade em IA', href: '/aeo-geo/premium', solid: true }}
                after={
                  <>
                    <p className="mt-3 flex items-start gap-2 rounded-lg border border-brand-vivid/40 bg-brand/10 p-3 text-sm font-semibold text-paper-pure"><Check />{GUARANTEE}</p>
                    <p className="mt-3 text-sm text-paper/75">As respostas das IAs variam de uma consulta para outra. O relatório é uma fotografia do momento em que foi gerado e não garante posição futura.</p>
                  </>
                }
              >
                {PREMIUM_HIGHLIGHTS.map((i) => <PlanItem key={i.t}><b className="text-paper-pure">{i.t}</b></PlanItem>)}
                <li>
                  <details className="text-sm text-paper/85">
                    <summary className="cursor-pointer py-1 text-brand-vivid">Ver tudo que está incluído</summary>
                    <ul className="mt-2 flex flex-col gap-2">
                      {PREMIUM_MORE.map((i) => <li key={i.t}><b className="text-paper-pure">{i.t}</b> {i.d}</li>)}
                      <li><b className="text-paper-pure">Entrega:</b> em até 30 minutos, por e-mail, com página online e PDF.</li>
                    </ul>
                  </details>
                </li>
              </PlanCard>
            )}

            {monitor && (
              <PlanCard
                name="Monitor AEO e GEO" tag="Para acompanhar todo mês"
                price={prices.monitor} note="por mês, cancele quando quiser"
                sub={premium ? `Dois relatórios avulsos custam ${prices.two}. No Monitor, por ${mPrice} a medição se repete todo mês.` : undefined}
                cta={{ label: 'Conhecer o Monitor', href: '/aeo-geo/monitor' }}
              >
                <PlanItem>Medição automática todo mês, com a primeira na hora</PlanItem>
                <PlanItem>Página de evolução mês a mês</PlanItem>
                <PlanItem>Alerta quando um concorrente passa a sua empresa</PlanItem>
                <PlanItem>Plano de ação a cada rodada</PlanItem>
              </PlanCard>
            )}
          </div>
        </section>
      )}

      {/* Quem faz */}
      <section className={`${wide} py-8`}>
        <h2 className={h2}>Quem está por trás da Veja-IA</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-ink-line bg-ink-card p-5">
            <p className="vj-display mb-2 text-xl text-paper-pure">MudAção</p>
            <p className="text-sm text-paper/80">Consultoria em cultura, estratégia e liderança. Responsável pela Veja-IA e controladora dos dados.</p>
          </div>
          <div className="rounded-xl border border-ink-line bg-ink-card p-5">
            <p className="vj-display mb-2 text-xl text-paper-pure">Sales Club</p>
            <p className="text-sm text-paper/80">Consultoria em estruturação comercial: transforma a venda em processo previsível, medido e repetível.</p>
          </div>
        </div>
        <Partners className="mt-5" label={false} />
      </section>

      {/* FAQ */}
      <section className={`${wide} py-8`}>
        <h2 className={h2}>Perguntas frequentes sobre visibilidade em IA</h2>
        <div className="flex max-w-3xl flex-col gap-2">
          {faq().map((f) => (
            <details key={f.q} className="rounded-lg border border-ink-line bg-ink-card p-4">
              <summary className="cursor-pointer text-sm font-bold text-paper-pure">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className={`${wide} py-10`}>
        <div className="rounded-2xl border border-brand-vivid/40 bg-brand/15 p-8 text-center">
          <h2 className="mb-4 text-2xl text-paper-pure sm:text-3xl">Descubra em minutos se as IAs recomendam sua empresa</h2>
          <a className="btn-primary min-h-[48px] text-base" href="#teste">Fazer o teste grátis</a>
          <p className="mt-3 text-sm text-paper/75">Grátis, sem cartão, resultado no seu e-mail.</p>
        </div>
      </section>

      <BrandFooter page="lp" />
      <MobileCtaBar />
    </main>
  )
}

function PlanItem({ children }: { children: React.ReactNode }) {
  return <li className="flex items-start gap-2 text-sm text-paper/90"><Check /><span>{children}</span></li>
}

function PlanCard({
  name, tag, price, strike, note, sub, cta, highlight = false, children, after,
}: {
  name: string; tag?: string; price: string; strike?: string; note: string; sub?: string
  cta: { label: string; href: string; solid?: boolean }; highlight?: boolean
  children: React.ReactNode; after?: React.ReactNode
}) {
  return (
    <div className={`flex flex-col rounded-2xl border p-5 sm:p-6 ${highlight ? 'border-brand-vivid bg-ink-card shadow-[0_0_60px_rgba(99,56,223,0.25)]' : 'border-ink-line bg-ink-card'}`}>
      <div className="mb-3 flex min-h-[28px] items-start justify-between gap-2 lg:min-h-[56px]">
        <h3 className="vj-display text-lg text-paper-pure">{name}</h3>
        {tag && <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-paper-pure">{tag}</span>}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        {strike && <span className="text-base text-paper/60 line-through">{strike}</span>}
        <span className="vj-display text-4xl text-paper-pure">{price}</span>
        <span className="text-sm text-paper/75">{note}</span>
      </p>
      {sub && <p className="mt-1 text-sm text-paper/85">{sub}</p>}
      <ul className="my-5 flex flex-1 flex-col gap-3">{children}</ul>
      <a href={cta.href} className={`${cta.solid ? 'btn-primary' : 'btn-secondary border-brand-vivid'} min-h-[48px] text-center`}>{cta.label}</a>
      {after}
    </div>
  )
}
