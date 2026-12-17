import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { UtmCapture } from '@/components/aeo/UtmCapture'
import { MobileCtaBar } from '@/components/vejaia/MobileCtaBar'
import { SiteHeader } from '@/components/vejaia/SiteHeader'
import { getBrand } from '@/lib/aeo/brand'
import { EXEMPLO as E } from '@/lib/aeo/lp/exemplo'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { siteBase } from '@/lib/aeo/premium/config'

// Rota so da Veja-IA: em qualquer outra marca responde 404 (e nao entra no build estatico).
const TITLE = 'Relatório de exemplo: veja o que a Veja-IA entrega'
const DESCRIPTION = 'Um relatório real de visibilidade em IA (ChatGPT, Perplexity, Claude e Gemini), com o concorrente anonimizado.'

export function generateMetadata(): Metadata {
  if (getBrand().id !== 'vejaia') return { robots: { index: false, follow: false } }
  const url = `${siteBase()}/exemplo`
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title: TITLE, description: DESCRIPTION, url, type: 'website', locale: 'pt_BR', siteName: getBrand().name },
  }
}

const wide = 'mx-auto w-full max-w-5xl px-5'
const h2 = 'mb-4 text-2xl text-paper-pure'

export default function ExemploPage() {
  if (getBrand().id !== 'vejaia') notFound()
  return (
    <main className="pb-16 md:pb-0">
      <MetaPixel />
      <UtmCapture />
      <SiteHeader cta={{ label: 'Gerar o meu', href: '/#teste' }} showMonitor={monitorEnabled()} />

      <section className={`${wide} pb-6 pt-10`}>
        <p className="mb-3 inline-block rounded-full border border-brand-vivid/50 bg-brand/15 px-3 py-1 text-sm font-semibold text-paper-pure">
          Relatório real, concorrentes anonimizados
        </p>
        <h1 className="mb-3 text-3xl leading-tight text-paper-pure sm:text-4xl">Assim é o relatório de visibilidade em IA</h1>
        <p className="max-w-3xl text-base text-paper/90">
          Este é o relatório completo da própria MudAção ({E.host}), gerado em {E.generatedAt}. O concorrente aparece como &quot;{E.rival}&quot;.
          O resultado não é o de uma empresa de sucesso: é o retrato honesto de uma consultoria conhecida que ainda não é citada pelas IAs. É exatamente isso que o relatório mostra.
        </p>
        <Link className="btn-primary mt-5 min-h-[48px] text-base" href="/#teste" prefetch={false}>Gerar o meu</Link>
      </section>

      {/* Placar */}
      <section className={`${wide} py-6`}>
        <h2 className={h2}>Placar de presença nas IAs</h2>
        <ul className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { n: String(E.totalAnswers), l: 'respostas reais de IA analisadas' },
            { n: String(E.questions), l: 'perguntas de comprador' },
            { n: '4', l: `IAs consultadas: ${E.engines.join(', ')}` },
            { n: '0%', l: 'presença da MudAção nas perguntas abertas' },
          ].map((s) => (
            <li key={s.l} className="rounded-xl border border-ink-line bg-ink-card p-4">
              <p className="vj-display text-3xl text-paper-pure sm:text-4xl">{s.n}</p>
              <p className="mt-1 text-sm text-paper/80">{s.l}</p>
            </li>
          ))}
        </ul>
        <div className="rounded-xl border border-ink-line bg-ink-card p-5">
          <p className="mb-3 text-sm text-paper/80">Citações em {E.totalAnswers} respostas</p>
          <div className="flex flex-col gap-4">
            {E.overall.map((r) => (
              <div key={r.label}>
                <div className="mb-1 flex justify-between text-sm"><span className="text-paper/90">{r.label}</span><span className="text-paper-pure">{r.mentioned} de {r.total} ({r.pct}%)</span></div>
                <div className="h-3 w-full rounded-full bg-ink-line"><div className="h-full rounded-full bg-brand-vivid" style={{ width: `${Math.max(r.pct, 1)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Resumo do decisor */}
      <section className={`${wide} py-6`}>
        <h2 className={h2}>Resumo para o decisor</h2>
        <ol className="flex max-w-3xl flex-col gap-3">
          {E.summary.map((t, i) => (
            <li key={i} className="flex gap-3 text-base text-paper/90">
              <span className="vj-display mt-0.5 w-6 shrink-0 text-xl text-brand-vivid">{i + 1}</span><span>{t}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Perguntas por etapa */}
      <section className={`${wide} py-6`}>
        <h2 className={h2}>Pergunta por pergunta</h2>
        <p className="mb-4 max-w-3xl text-base text-paper/90">As 21 perguntas que um comprador faz, da descoberta à decisão. Em todas, as duas marcas tiveram 0 citações em 4 IAs.</p>
        <div className="flex flex-col gap-2">
          {E.stages.map((s) => (
            <details key={s.id} className="rounded-xl border border-ink-line bg-ink-card p-4">
              <summary className="cursor-pointer text-base font-bold text-paper-pure">{s.id} <span className="text-sm font-normal text-paper/75">({s.qs.length} perguntas). {s.note}</span></summary>
              <ul className="mt-3 flex flex-col gap-2">
                {s.qs.map((q) => (
                  <li key={q} className="flex items-start justify-between gap-3 border-t border-ink-line pt-2 text-sm text-paper/85">
                    <span>{q}</span><span className="shrink-0 text-paper/70">0 de 4 IAs</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      {/* O que as IAs dizem */}
      <section className={`${wide} py-6`}>
        <h2 className={h2}>O que as IAs dizem sobre a marca</h2>
        <p className="mb-4 max-w-3xl text-base text-paper/90">Perguntas diretas sobre a MudAção, uma IA por vez.</p>
        <div className="grid gap-3 md:grid-cols-2">
          {E.brandView.map((v) => (
            <div key={v.engine} className="rounded-xl border border-ink-line bg-ink-card p-4">
              <p className="mb-1 flex items-center justify-between text-base font-bold text-paper-pure">{v.engine}
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${v.knows ? 'bg-teal/20 text-teal' : 'border border-mute/40 text-paper/80'}`}>{v.knows ? 'Conhece a marca' : 'Não conhece'}</span>
              </p>
              <p className="text-sm text-paper/80">{v.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trilhas */}
      <section className={`${wide} py-6`}>
        <h2 className={h2}>Plano de ação em duas trilhas</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {([['Trilha técnica', 'Para o time de site ou de TI.', E.plans.tech], ['Trilha de conteúdo', 'Para marketing e vendas.', E.plans.content]] as const).map(([t, d, items]) => (
            <div key={t} className="rounded-xl border border-ink-line bg-ink-card p-5">
              <p className="vj-display text-lg text-paper-pure">{t}</p>
              <p className="mb-3 text-sm text-paper/75">{d}</p>
              {items.map((a) => (
                <div key={a.title}>
                  <p className="mb-1 text-base font-bold text-paper-pure">{a.title} <span className="ml-1 rounded-full bg-brand px-2 py-0.5 text-xs font-semibold">Prioridade {a.priority.toLowerCase()}</span></p>
                  <p className="mb-1 text-sm text-paper/80"><b className="text-paper-pure">Por quê:</b> {a.why}</p>
                  <p className="text-sm text-paper/80"><b className="text-paper-pure">Como:</b> {a.how}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="mt-5 max-w-3xl text-sm text-paper/75">As respostas das IAs variam de uma consulta para outra. O relatório é uma fotografia do momento em que foi gerado e não garante posição futura.</p>
      </section>

      <section id="gerar" className={`${wide} py-10`}>
        <div className="rounded-2xl border border-brand-vivid/40 bg-brand/15 p-8 text-center">
          <h2 className="mb-4 text-2xl text-paper-pure sm:text-3xl">Quer ver como a sua empresa aparece?</h2>
          <Link className="btn-primary min-h-[48px] text-base" href="/#teste" prefetch={false}>Gerar o meu</Link>
          <p className="mt-3 text-sm text-paper/75">Comece pelo teste grátis, sem cartão.</p>
        </div>
      </section>

      <BrandFooter page="lp" />
      <MobileCtaBar targetId="gerar" label="Gerar o meu" />
    </main>
  )
}
