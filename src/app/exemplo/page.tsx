import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { MetaPixel } from '@/components/aeo/MetaPixel'
import { UtmCapture } from '@/components/aeo/UtmCapture'
import { ExemploCasos } from '@/components/vejaia/ExemploCasos'
import { MobileCtaBar } from '@/components/vejaia/MobileCtaBar'
import { SiteHeader } from '@/components/vejaia/SiteHeader'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { siteBase } from '@/lib/aeo/premium/config'

// Rota so da Veja-IA: em qualquer outra marca responde 404 (e nao entra no build estatico).
const TITLE = 'Relatório de exemplo: veja o que a Veja-IA entrega'
const DESCRIPTION = 'Três relatórios reais de visibilidade em IA (ChatGPT, Perplexity, Claude e Gemini): consultoria, varejo de moda e bancos digitais.'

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

export default function ExemploPage() {
  if (getBrand().id !== 'vejaia') notFound()
  return (
    <main className="pb-16 md:pb-0">
      <MetaPixel />
      <UtmCapture />
      <SiteHeader cta={{ label: 'Gerar o meu', href: '/#teste' }} showMonitor={monitorEnabled()} />

      <section className={`${wide} pb-4 pt-10`}>
        <h1 className="mb-3 text-3xl leading-tight text-paper-pure sm:text-4xl">Assim é o relatório de visibilidade em IA</h1>
        <p className="mb-5 max-w-3xl text-base text-paper/90">
          Três relatórios reais, de três mercados diferentes. Escolha um e veja o que a Veja-IA entrega: quem as IAs citam, em qual posição, em quais perguntas e o que fazer para mudar isso.
        </p>
        <Link className="btn-primary min-h-[48px] text-base" href="/#teste" prefetch={false}>Gerar o meu</Link>
      </section>

      <section className={`${wide} py-4`}>
        <ExemploCasos />
        <p className="mt-5 max-w-3xl text-sm text-paper/75">As respostas das IAs variam de uma consulta para outra. Cada relatório é uma fotografia do momento em que foi gerado e não garante posição futura.</p>
      </section>

      <section id="gerar" className={`${wide} py-10`}>
        <div className="rounded-2xl border border-brand-vivid/40 bg-brand/15 p-8 text-center">
          <h2 className="mb-4 text-2xl text-paper-pure sm:text-3xl">Quer ver como a sua empresa aparece?</h2>
          <Link className="btn-primary min-h-[48px] text-base" href="/#teste" prefetch={false}>Gerar o meu</Link>
          <p className="mt-3 text-sm text-paper/75">Comece pelo teste grátis, sem cartão.</p>
          {monitorEnabled() && <p className="mt-2 text-sm text-paper/75">Quer acompanhar toda semana? <Link className="underline" href="/aeo-geo/monitor" prefetch={false}>Conheça o Monitor</Link>.</p>}
        </div>
      </section>

      <BrandFooter page="lp" />
      <MobileCtaBar targetId="gerar" label="Gerar o meu" />
    </main>
  )
}
