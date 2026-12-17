import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { SiteHeader } from '@/components/vejaia/SiteHeader'
import { Markdown } from '@/components/artigos/Markdown'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { siteBase } from '@/lib/aeo/premium/config'
import { ARTIGOS, artigoMdUrl, artigosEnabled, artigosIndexUrl, artigoUrl, getArtigo } from '@/lib/aeo/artigos'
import { extractFaq, parseMarkdown } from '@/lib/aeo/artigos/markdown'

type Props = { params: Promise<{ slug: string }> }

// Somente Veja-IA. Em qualquer outra marca nada e pre-renderizado e a rota responde 404 sob demanda.
export function generateStaticParams() {
  return artigosEnabled() ? ARTIGOS.map((a) => ({ slug: a.slug })) : []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = artigosEnabled() ? getArtigo((await params).slug) : undefined
  if (!a) return { robots: { index: false, follow: false } }
  const url = artigoUrl(a.slug)
  return {
    title: a.metaTitle,
    description: a.description,
    // O layout raiz marca noindex (app de palco); os artigos sao indexaveis.
    robots: { index: true, follow: true },
    alternates: { canonical: url, types: { 'text/markdown': artigoMdUrl(a.slug) } },
    openGraph: {
      title: a.metaTitle, description: a.description, url, type: 'article', locale: 'pt_BR', siteName: getBrand().name,
      publishedTime: a.datePublished, modifiedTime: a.dateModified,
    },
    twitter: { card: 'summary', title: a.metaTitle, description: a.description },
  }
}

const wrap = 'mx-auto w-full max-w-3xl px-5'

const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default async function ArtigoPage({ params }: Props) {
  const a = artigosEnabled() ? getArtigo((await params).slug) : undefined
  if (!a) notFound()

  const b = getBrand()
  const url = artigoUrl(a.slug)
  const blocks = parseMarkdown(a.markdown)
  const faq = extractFaq(blocks)
  const org = { '@type': 'Organization', name: b.name, url: b.siteUrl, ...(b.assets ? { logo: `${b.siteUrl}${b.assets.icon512}` } : {}) }
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: a.title,
        description: a.description,
        url,
        mainEntityOfPage: url,
        inLanguage: 'pt-BR',
        datePublished: a.datePublished,
        dateModified: a.dateModified,
        author: org,
        publisher: org,
        isPartOf: { '@type': 'Blog', name: `Artigos ${b.name}`, url: artigosIndexUrl() },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: b.name, item: `${siteBase()}/` },
          { '@type': 'ListItem', position: 2, name: 'Artigos', item: artigosIndexUrl() },
          { '@type': 'ListItem', position: 3, name: a.title, item: url },
        ],
      },
      ...(faq.length
        ? [{ '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }]
        : []),
    ],
  }

  return (
    <main>
      <SiteHeader cta={{ label: 'Teste grátis', href: '/#teste' }} showMonitor={monitorEnabled()} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <article className={`${wrap} pb-10 pt-8`}>
        <nav aria-label="Trilha" className="mb-4 text-xs text-mute">
          <Link className="underline" href="/" prefetch={false}>{b.name}</Link> / <Link className="underline" href="/artigos">Artigos</Link>
        </nav>
        <header className="mb-8">
          <h1 className="mb-3 text-3xl font-bold leading-tight text-paper-pure sm:text-4xl">{a.title}</h1>
          <p className="text-xs text-mute">
            Por {b.name} · Publicado em <time dateTime={a.datePublished}>{fmtDate(a.datePublished)}</time>
            {a.dateModified !== a.datePublished && <> · Atualizado em <time dateTime={a.dateModified}>{fmtDate(a.dateModified)}</time></>}
          </p>
        </header>
        <Markdown blocks={blocks} />
        <aside className="mt-10 rounded-lg border border-ink-line bg-ink-card p-5">
          <p className="mb-3 text-sm font-bold text-paper-pure">Veja se a sua empresa aparece nas respostas das IAs</p>
          <div className="flex flex-wrap gap-3">
            <Link className="btn-primary" href="/" prefetch={false}>Fazer o teste grátis</Link>
            {monitorEnabled() && <Link className="btn-secondary" href="/aeo-geo/monitor">Conhecer o Monitor AEO e GEO</Link>}
          </div>
        </aside>
        <p className="mt-6 text-xs text-mute"><a className="underline" href={`/artigos/${a.slug}.md`}>Versão em Markdown deste artigo</a></p>
      </article>
      <BrandFooter page="lp" />
    </main>
  )
}
