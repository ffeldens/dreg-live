import type { Metadata } from 'next'
import { AeoForm } from '@/components/aeo/AeoForm'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { BrandMark } from '@/components/aeo/BrandMark'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { UtmCapture } from '@/components/aeo/UtmCapture'
import { formatBRL, premiumEnabled, premiumPriceCents, siteBase } from '@/lib/aeo/premium/config'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { monitorPrice } from '@/lib/aeo/monitor/content'
import { CHECKS, faq, LP_DESCRIPTION, LP_TITLE, PREMIUM_ITEMS, STEPS } from '@/lib/aeo/lp/content'
import { VejaiaLanding } from '@/components/vejaia/VejaiaLanding'

// Na Veja-IA a LP e a raiz do dominio (rewrite / -> /aeo-geo): canonical na raiz. Sales Club: historico.
const URL_LP = getBrand().id === 'vejaia' ? `${siteBase()}/` : `${siteBase()}/aeo-geo`

// O layout raiz marca noindex (app de palco); esta LP e a unica rota publica indexavel.
export const metadata: Metadata = {
  title: LP_TITLE,
  description: LP_DESCRIPTION,
  alternates: { canonical: URL_LP },
  robots: { index: true, follow: true },
  openGraph: { title: LP_TITLE, description: LP_DESCRIPTION, url: URL_LP, type: 'website', locale: 'pt_BR', siteName: getBrand().name },
  twitter: { card: 'summary', title: LP_TITLE, description: LP_DESCRIPTION },
}

function jsonLd(premium: boolean) {
  const b = getBrand()
  const provider = {
    '@type': 'Organization', name: b.name, url: b.siteUrl,
    ...(b.id === 'vejaia' && b.assets ? { logo: `${b.siteUrl}${b.assets.icon512}` } : {}),
  }
  const offer = (name: string, price: string, url: string) => ({
    '@type': 'Offer', name, price, priceCurrency: 'BRL', url, availability: 'https://schema.org/InStock',
  })
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        '@id': `${URL_LP}#service`,
        name: 'Diagnóstico AEO e GEO: seu site aparece nas IAs?',
        serviceType: 'Avaliação de visibilidade em mecanismos de resposta e IAs generativas',
        description: LP_DESCRIPTION,
        url: URL_LP,
        inLanguage: 'pt-BR',
        areaServed: 'BR',
        provider,
        offers: [
          offer('Teste grátis de prontidão para IAs', '0', URL_LP),
          ...(premium ? [offer('Relatório Premium de Visibilidade em IA', (premiumPriceCents() / 100).toFixed(2), `${siteBase()}/aeo-geo/premium`)] : []),
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq().map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  }
}

const wrap = 'mx-auto w-full max-w-3xl px-5'
const h2 = 'mb-4 text-2xl font-bold text-paper-pure'

export default function AeoGeoPage() {
  const premium = premiumEnabled()
  const monitor = monitorEnabled()
  const price = formatBRL(premiumPriceCents())
  // Veja-IA: LP de conversao propria (cabecalho fixo, formulario em 2 etapas, planos lado a lado). Sales Club: layout historico abaixo.
  if (getBrand().id === 'vejaia') {
    return (
      <>
        <MetaPixel />
        <UtmCapture />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(premium)).replace(/</g, '\\u003c') }} />
        <VejaiaLanding premium={premium} monitor={monitor} />
      </>
    )
  }
  return (
    <main>
      <MetaPixel />
      <UtmCapture />
      <BrandMark />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(premium)).replace(/</g, '\\u003c') }} />

      <header className={`${wrap} pb-10 pt-12`}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand-vivid">{`${getBrand().name} · AEO e GEO`}</p>
        <h1 className="mb-4 text-3xl font-bold leading-tight text-paper-pure sm:text-4xl">
          Seu cliente já pergunta ao ChatGPT quem resolve o problema dele. A sua empresa aparece?
        </h1>
        <p className="mb-6 text-base text-paper/90">
          Faça o diagnóstico gratuito do seu site para as IAs. Informe o seu endereço e o de um concorrente. Em minutos você recebe por e-mail uma
          avaliação técnica preliminar, de 0 a 100, de quão preparado o seu site está para ser encontrado e citado por buscadores e inteligências artificiais.
        </p>
        <a className="btn-primary" href="#teste">Fazer o teste grátis</a>
        <p className="mt-2 text-xs text-mute">Sem cartão. Sem cadastro longo. Resultado no seu e-mail.</p>
      </header>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Meu site não aparece nas IAs. E agora?</h2>
        <div className="flex flex-col gap-3 text-sm leading-relaxed text-paper/90">
          <p>Até pouco tempo, quem queria um fornecedor abria o Google e clicava em alguns links. Hoje, uma parte crescente dessas pessoas faz a pergunta direto para o ChatGPT, o Gemini, o Perplexity ou o Claude: &quot;qual a melhor consultoria para estruturar meu time comercial?&quot;, &quot;quem faz esse serviço em São Paulo?&quot;.</p>
          <p>A IA responde com poucas empresas. Quem não está na resposta, nem entra na comparação.</p>
          <p>Isso muda a pergunta que todo empresário e líder comercial precisa fazer. Não é só &quot;estou bem posicionado no Google?&quot;. É &quot;quando alguém pergunta a uma IA sobre o meu mercado, a minha empresa é citada?&quot;.</p>
          <p>Duas siglas descrevem esse trabalho:</p>
          <ul className="flex flex-col gap-2">
            <li><b className="text-paper-pure">AEO (Answer Engine Optimization):</b> preparar o seu site para ser usado como resposta por buscadores e assistentes que respondem perguntas, em vez de só listar links.</li>
            <li><b className="text-paper-pure">GEO (Generative Engine Optimization):</b> preparar o seu conteúdo para ser lido, entendido e citado por IAs generativas, como ChatGPT, Gemini, Claude e Perplexity.</li>
          </ul>
          <p>Muita empresa boa tem um site que as IAs simplesmente não conseguem ler direito. Ou bloqueia os robôs sem querer. Ou não explica com clareza o que faz. O primeiro passo é saber onde você está.</p>
        </div>
      </section>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Como funciona o diagnóstico gratuito</h2>
        <ol className="flex flex-col gap-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-3 text-sm">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-paper-pure">{i + 1}</span>
              <span className="text-paper/90"><b className="text-paper-pure">{s.t}</b> {s.d}</span>
            </li>
          ))}
        </ol>
        <a className="btn-primary mt-6" href="#teste">Fazer o teste grátis</a>
      </section>

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>O que o diagnóstico verifica no seu site</h2>
        <p className="mb-4 text-sm text-paper/90">Cada item abaixo influencia se uma IA consegue encontrar, entender e citar a sua empresa. Explicamos todos sem jargão.</p>
        <dl className="flex flex-col gap-4">
          {CHECKS.map((c) => (
            <div key={c.t} className="rounded-lg border border-ink-line bg-ink-card p-4">
              <dt className="mb-1 text-sm font-bold text-paper-pure">{c.t}</dt>
              <dd className="text-sm text-paper/80">{c.d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-paper/90"><b className="text-paper-pure">Importante:</b> a nota de 0 a 100 é uma avaliação técnica preliminar de prontidão. Ela mede o quanto o seu site está preparado, não a posição que ele ocupa nas respostas das IAs. Para medir a presença real da marca nas respostas, existe o relatório completo, abaixo.</p>
      </section>

      {premium && (
        <section className={`${wrap} py-8`} id="premium">
          <h2 className={h2}>Relatório de Visibilidade em IA: veja o que o ChatGPT, o Perplexity, o Claude e o Gemini respondem sobre o seu mercado</h2>
          <p className="mb-4 text-sm text-paper/90">O teste gratuito mostra se o seu site está preparado. O relatório completo mostra o que as IAs realmente dizem quando um comprador pergunta.</p>
          <ul className="mb-4 flex flex-col gap-3 text-sm text-paper/90">
            {PREMIUM_ITEMS.map((i) => (
              <li key={i.t} className="flex gap-2"><span className="text-brand-vivid">✓</span><span><b className="text-paper-pure">{i.t}</b> {i.d}</span></li>
            ))}
          </ul>
          <p className="mb-1 text-sm text-paper/90"><b className="text-paper-pure">Entrega:</b> em até 30 minutos, por e-mail, com página online e PDF, para você consultar e repassar ao time.</p>
          <p className="mb-1 text-lg font-bold text-paper-pure">{price} <span className="text-sm font-normal text-mute">pagamento único</span></p>
          <p className="mb-1 text-sm text-paper/90">{`Tem um código ${getBrand().promoOwner}? Use no campo`} &quot;Código promocional&quot; do formulário de pedido.</p>
          <p className="mb-4 text-xs text-mute">As respostas das IAs variam de uma consulta para outra. O relatório é uma fotografia do momento em que foi gerado e não garante posição futura.</p>
          <a className="btn-primary" href="/aeo-geo/premium">Quero o Relatório de Visibilidade em IA</a>
        </section>
      )}

      {monitor && (
        <section className={`${wrap} py-8`} id="monitor">
          <h2 className={h2}>Quer acompanhar isso todo mês? Conheça o Monitor AEO e GEO</h2>
          <p className="mb-3 text-sm text-paper/90">As respostas das IAs mudam e os seus concorrentes também se movem. O Monitor refaz a medição todo mês, mostra a evolução e avisa quando um concorrente passa a sua empresa.</p>
          <p className="mb-4 text-lg font-bold text-paper-pure">{monitorPrice()} <span className="text-sm font-normal text-mute">por mês, cancele quando quiser</span></p>
          <a className="btn-primary" href="/aeo-geo/monitor">Conhecer o Monitor</a>
        </section>
      )}

      <section className={`${wrap} py-8`}>
        <h2 className={h2}>Perguntas frequentes sobre visibilidade em IA</h2>
        <div className="flex flex-col gap-2">
          {faq().map((f) => (
            <details key={f.q} className="rounded-lg border border-ink-line bg-ink-card p-4">
              <summary className="cursor-pointer text-sm font-bold text-paper-pure">{f.q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-paper/80">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="teste" className={`${wrap} scroll-mt-6 py-8`}>
        <AeoForm embedded premium={premium} />
      </section>

      <BrandFooter page="lp" />
    </main>
  )
}
