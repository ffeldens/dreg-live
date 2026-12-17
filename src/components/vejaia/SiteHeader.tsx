import Link from 'next/link'
import { getBrand } from '@/lib/aeo/brand'

export interface HeaderCta { label: string; href: string }

const LINKS = [
  { label: 'Como funciona', href: '/#como-funciona' },
  { label: 'Relatório completo', href: '/#planos' },
  { label: 'Monitor', href: '/aeo-geo/monitor' },
  { label: 'Artigos', href: '/artigos' },
]

/** Cabecalho fixo da Veja-IA: logo, navegacao (so desktop) e botao de acao sempre visivel. */
export function SiteHeader({ cta, showMonitor = true }: { cta: HeaderCta; showMonitor?: boolean }) {
  const b = getBrand()
  if (!b.assets) return null
  const links = LINKS.filter((l) => showMonitor || l.href !== '/aeo-geo/monitor')
  return (
    <header className="sticky top-0 z-40 border-b border-mute/20 bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/" prefetch={false} aria-label={b.name} className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.assets.logoReverse} alt={b.name} width={139} height={40} className="h-8 w-auto" />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-6 text-sm text-paper/85 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} prefetch={false} className="py-2 hover:text-paper-pure">{l.label}</Link>
          ))}
        </nav>
        <Link href={cta.href} prefetch={false} className="btn-primary min-h-[40px] rounded-full px-5 py-2">{cta.label}</Link>
      </div>
    </header>
  )
}
