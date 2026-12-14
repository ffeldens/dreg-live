import { getBrand } from '@/lib/aeo/brand'

const wrap = 'mx-auto w-full max-w-3xl px-5'

/** Rodape das paginas publicas (LP e Monitor). `extraLinks` entram antes dos links da marca. */
export function BrandFooter({ page, extraLinks = [] }: { page: 'lp' | 'monitor'; extraLinks?: { label: string; url: string }[] }) {
  const b = getBrand()
  const f = b.footer
  return (
    <footer className={`${wrap} pb-12 pt-6 text-sm text-paper/80`}>
      <p className="mb-1 font-bold text-paper-pure">{page === 'lp' ? f.lpTitle : f.monitorTitle}</p>
      <p className="mb-2">{page === 'lp' ? f.lpBlurb : f.monitorBlurb}</p>
      {f.tagline && <p className="mb-3 italic">{f.tagline}</p>}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {[...extraLinks, ...f.links].map((l) => (
          <a key={l.url + l.label} className="underline" href={l.url}>{l.label}</a>
        ))}
      </p>
      {b.partnership && <p className="mt-3 text-xs text-mute">{b.partnership}</p>}
      {f.legalLine && <p className="mt-1 text-xs text-mute">{f.legalLine}</p>}
    </footer>
  )
}
