import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BrandFooter } from '@/components/aeo/BrandFooter'
import { BrandMark } from '@/components/aeo/BrandMark'
import { SiteHeader } from '@/components/vejaia/SiteHeader'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { getBrand } from '@/lib/aeo/brand'
import { siteBase } from '@/lib/aeo/premium/config'
import { ARTIGOS, artigoPath, artigosEnabled, artigosIndexUrl, artigoUrl } from '@/lib/aeo/artigos'

const TITLE = 'Artigos sobre AEO e GEO: visibilidade da sua empresa nas IAs'
const DESCRIPTION = 'Guias da Veja-IA sobre AEO, GEO e como as IAs escolhem as marcas que citam: o que é, como medir e por onde começar.'

export const metadata: Metadata = artigosEnabled()
  ? {
      title: TITLE,
      description: DESCRIPTION,
      robots: { index: true, follow: true },
      alternates: { canonical: artigosIndexUrl() },
      openGraph: { title: TITLE, description: DESCRIPTION, url: artigosIndexUrl(), type: 'website', locale: 'pt_BR', siteName: getBrand().name },
      twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
    }
  : { robots: { index: false, follow: false } }

const wrap = 'mx-auto w-full max-w-3xl px-5'

const fmtDate = (iso: string) => iso.split('-').reverse().join('/')

export default function ArtigosPage() {
  if (!artigosEnabled()) notFound()
  const b = getBrand()
  const list = [...ARTIGOS].sort((x, y) => y.datePublished.localeCompare(x.datePublished))
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${artigosIndexUrl()}#collection`,
        name: TITLE,
        description: DESCRIPTION,
        url: artigosIndexUrl(),
        inLanguage: 'pt-BR',
        isPartOf: { '@type': 'WebSite', name: b.name, url: b.siteUrl },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: list.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: artigoUrl(a.slug), name: a.title })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: b.name, item: `${siteBase()}/` },
          { '@type': 'ListItem', position: 2, name: 'Artigos', item: artigosIndexUrl() },
        ],
      },
    ],
  }
  return (
    <main>
      <SiteHeader cta={{ label: 'Teste grátis', href: '/#teste' }} showMonitor={monitorEnabled()} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <header className={`${wrap} pb-6 pt-8`}>
        <nav aria-label="Trilha" className="mb-4 text-xs text-mute"><Link className="underline" href="/" prefetch={false}>{b.name}</Link> / Artigos</nav>
        <h1 className="mb-3 text-3xl font-bold leading-tight text-paper-pure sm:text-4xl">Artigos sobre AEO e GEO</h1>
        <p className="text-base text-paper/90">{DESCRIPTION}</p>
      </header>
      <section className={`${wrap} pb-10`}>
        <ul className="flex flex-col gap-4">
          {list.map((a) => (
            <li key={a.slug} className="rounded-lg border border-ink-line bg-ink-card p-5">
              <h2 className="mb-2 text-lg font-bold text-paper-pure"><Link className="underline" href={artigoPath(a.slug)}>{a.title}</Link></h2>
              <p className="mb-2 text-sm text-paper/80">{a.description}</p>
              <p className="text-xs text-mute">Publicado em <time dateTime={a.datePublished}>{fmtDate(a.datePublished)}</time></p>
            </li>
          ))}
        </ul>
      </section>
      <BrandFooter page="lp" />
    </main>
  )
}
