import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { BrandMark } from '@/components/aeo/BrandMark'
import { SiteHeader } from '@/components/vejaia/SiteHeader'
import { MobileCtaBar } from '@/components/vejaia/MobileCtaBar'
import { premiumEnabled } from '@/lib/aeo/premium/config'
import { planPrices } from '@/lib/aeo/lp/vejaia'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { UtmCapture } from '@/components/aeo/UtmCapture'
import { PremiumForm } from '@/components/aeo/PremiumForm'
import { siteBase } from '@/lib/aeo/premium/config'
import { getBrand, lgpdText } from '@/lib/aeo/brand'
import { monitorEnabled, MONITOR_PRICE_CENTS } from '@/lib/aeo/monitor/config'
import { MONITOR_DESCRIPTION, MONITOR_ITEMS, MONITOR_STEPS, MONITOR_TITLE, monitorFaq, monitorPrice, twoSingleReports } from '@/lib/aeo/monitor/content'

const URL_LP = `${siteBase()}/aeo-geo/monitor`

// O layout raiz marca noindex (app de palco); a LP do Monitor e indexavel, como a /aeo-geo.
export const metadata: Metadata = {
  title: MONITOR_TITLE,
  description: MONITOR_DESCRIPTION,
  alternates: { canonical: URL_LP },
  robots: { index: true, follow: true },
  openGraph: { title: MONITOR_TITLE, description: MONITOR_DESCRIPTION, url: URL_LP, type: 'website', locale: 'pt_BR', siteName: getBrand().name },
  twitter: { card: 'summary', title: MONITOR_TITLE, description: MONITOR_DESCRIPTION },
}

export const dynamic = 'force-dynamic' // a flag e lida em runtime: ligar/desligar a env nao exige novo build

function jsonLd() {
  const b = getBrand()
  const provider = {
    '@type': 'Organization', name: b.name, url: b.siteUrl,
    ...(b.id === 'vejaia' && b.assets ? { logo: `${b.siteUrl}${b.assets.icon512}` } : {}),
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${URL_LP}#service`,
        name: 'Monitor AEO e GEO: acompanhamento mensal da visibilidade nas IAs',
        serviceType: 'Monitoramento mensal de visibilidade em IAs generativas e mecanismos de resposta',
        description: MONITOR_DESCRIPTION,
        url: URL_LP,
        inLanguage: 'pt-BR',
        areaServed: 'BR',
        provider,
        offers: {
          '@type': 'Offer',
          name: 'Monitor AEO e GEO (assinatura mensal)',
          url: URL_LP,
          price: (MONITOR_PRICE_CENTS / 100).toFixed(2),
          priceCurrency: 'BRL',
          availability: 'https://schema.org/InStock',
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: (MONITOR_PRICE_CENTS / 100).toFixed(2),
            priceCurrency: 'BRL',
            billingDuration: 1,
            billingIncrement: 1,
            unitCode: 'MON',
          },
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: monitorFaq().map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  }
}

const wrap = 'mx-auto w-full max-w-3xl px-5'
const h2 = 'mb-4 text-2xl font-bold text-paper-pure'

export default async function MonitorPage({ searchParams }: { searchParams: Promise<{ cancelado?: string }> }) {
  if (!monitorEnabled()) notFound()
  const sp = await searchParams
  const price = monitorPrice()
  const vejaia = getBrand().id === 'vejaia'
  return (
    <main className={vejaia ? 'pb-16 md:pb-0' : undefined}>
      <MetaPixel />
      <UtmCapture />
      {vejaia ? <SiteHeader cta={{ label: 'Assinar', href: '#assinar' }} /> : <BrandMark />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()).replace(/</g, '\\u003c') }} />

      <header className={`${wrap} pb-10 pt-12`}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand-vivid">{`${getBrand().name} · Monitor AEO e GEO`}</p>
        <h1 className="mb-4 text-3xl font-bold leading-tight text-paper-pure sm:text-4xl">
          As IAs recomendam a sua empresa hoje. E daqui a três meses?
        </h1>
        <p className="mb-6 text-base text-paper/90">
          As respostas do ChatGPT, do Perplexity, do Claude e do Gemini mudam o tempo todo, e os seus concorrentes também estão trabalhando para
          aparecer nelas. O Monitor mede, todo mês e sozinho, quem as IAs citam no seu mercado, mostra a evolução e avisa quando um concorrente passa você.
        </p>
        <a className="btn-primary" href="#assinar">Assinar por {price} ao mês</a>
        <p className="mt-2 text-xs text-mute">Primeira medição na hora. Cancele quando quiser, sem multa.</p>
      </header>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Uma medição mostra onde você está. Várias mostram para onde você vai.</h2>
        <div className="flex flex-col gap-3 text-sm leading-relaxed text-paper/90">
          <p>Quando um comprador pergunta a uma IA &quot;quem faz isso bem no Brasil?&quot;, a resposta cita poucas empresas. Quem não está nela, nem entra na comparação.</p>
          <p>O problema é que essa resposta não é fixa. Um concorrente publica conteúdo novo, é citado por um portal relevante, e em poucas semanas passa a ocupar o seu lugar. Uma medição isolada não mostra isso. O acompanhamento mensal mostra.</p>
          <p>Com o Monitor, você sabe todo mês se a sua presença nas IAs subiu, caiu ou se alguém passou você, e tem o plano de ação do mês para reagir a tempo.</p>
        </div>
      </section>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>O que você recebe</h2>
        <ul className="flex flex-col gap-3 text-sm text-paper/90">
          {MONITOR_ITEMS.map((i) => (
            <li key={i.t} className="flex gap-2"><span className="text-brand-vivid">✓</span><span><b className="text-paper-pure">{i.t}</b> {i.d}</span></li>
          ))}
        </ul>
      </section>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Como funciona</h2>
        <ol className="flex flex-col gap-4">
          {MONITOR_STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-3 text-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-paper-pure">{i + 1}</span>
              <span className="text-paper/90"><b className="text-paper-pure">{s.t}</b> {s.d}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${wrap} py-8`} id="preco">
        <h2 className={h2}>Quanto custa</h2>
        <div className="rounded-lg border border-ink-line bg-ink-card p-5">
          <p className="mb-1 text-3xl font-bold text-paper-pure">{price} <span className="text-base font-normal text-mute">por mês</span></p>
          <p className="mb-3 text-sm text-paper/90">Dois relatórios avulsos custam {twoSingleReports()}. No Monitor, por {price} você tem a medição todo mês sem refazer o pedido, o histórico para comparar e o alerta de ultrapassagem.</p>
          <p className="text-xs text-mute">Cobrança recorrente mensal no cartão, até você cancelar. Sem fidelidade e sem multa.</p>
        </div>
        {vejaia && (
          <p className="mt-3 text-sm text-paper/80">
            Ainda não conhece a Veja-IA? <Link className="underline" href="/#teste" prefetch={false}>Faça o teste grátis</Link>.
            {premiumEnabled() && <> Quer começar por uma medição? <a className="underline" href="/aeo-geo/premium">Relatório de {planPrices().premium}</a>.</>}
          </p>
        )}
        <p className="mt-3 text-xs text-mute">As respostas das IAs variam de uma consulta para outra. Cada relatório é uma fotografia do momento em que foi gerado e não garante posição futura.</p>
      </section>

      <section id="assinar" className={`${wrap} scroll-mt-6 py-8`}>
        <h2 className={h2}>Assine o Monitor</h2>
        {sp.cancelado && <p className="mb-4 text-sm text-brand-vivid">Pagamento não concluído. Você pode preencher e tentar de novo.</p>}
        <PremiumForm
          price={price}
          endpoint="/api/aeo-monitor/order"
          promo={false}
          priceSuffix=" por mês"
          cta={`Assinar por ${price} ao mês`}
          lgpdText={lgpdText('este serviço')}
        />
        <p className="mt-3 text-xs text-mute">Ao assinar, você autoriza a cobrança recorrente de {price} por mês até cancelar.</p>
      </section>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Perguntas frequentes sobre o Monitor</h2>
        <div className="flex flex-col gap-2">
          {monitorFaq().map((f) => (
            <details key={f.q} className="rounded-lg border border-ink-line bg-ink-card p-4">
              <summary className="cursor-pointer text-sm font-bold text-paper-pure">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {vejaia && <MobileCtaBar targetId="assinar" label={`Assinar por ${price} ao mês`} />}
      <BrandFooter page="monitor" extraLinks={[{ label: 'Teste grátis do seu site', url: '/aeo-geo' }]} />
    </main>
  )
}
