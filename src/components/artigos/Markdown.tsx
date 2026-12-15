import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Block, Inline } from '@/lib/aeo/artigos/markdown'

function inline(nodes: Inline[]): ReactNode[] {
  return nodes.map((n, i) => {
    switch (n.t) {
      case 'text': return n.v
      case 'strong': return <b key={i} className="text-paper-pure">{inline(n.c)}</b>
      case 'em': return <em key={i}>{inline(n.c)}</em>
      case 'code': return <code key={i} className="rounded bg-ink-card px-1 py-0.5 text-[0.9em]">{n.v}</code>
      case 'link': {
        const cls = 'font-semibold text-brand-vivid underline'
        // Interno: next/link (a raiz e um rewrite da Veja-IA, entao sem prefetch). Externo e .md: <a> comum.
        return n.href.startsWith('/') && !n.href.endsWith('.md')
          ? <Link key={i} className={cls} href={n.href} prefetch={false}>{inline(n.c)}</Link>
          : <a key={i} className={cls} href={n.href}>{inline(n.c)}</a>
      }
    }
  })
}

/** Renderiza os blocos do parser como elementos React (sem HTML cru). */
export function Markdown({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-4 text-base leading-relaxed text-paper/90">
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'h2': return <h2 key={i} id={b.id} className="mt-6 scroll-mt-6 text-2xl font-bold text-paper-pure">{inline(b.c)}</h2>
          case 'h3': return <h3 key={i} id={b.id} className="mt-2 scroll-mt-6 text-lg font-bold text-paper-pure">{inline(b.c)}</h3>
          case 'p': return <p key={i}>{inline(b.c)}</p>
          case 'ul': return <ul key={i} className="flex list-disc flex-col gap-2 pl-6">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
          case 'ol': return <ol key={i} className="flex list-decimal flex-col gap-2 pl-6">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ol>
          case 'table':
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr>{b.head.map((c, j) => <th key={j} className="border-b border-ink-line px-3 py-2 font-bold text-paper-pure">{inline(c)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>{r.map((c, k) => <td key={k} className="border-b border-ink-line px-3 py-2 align-top">{inline(c)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
        }
      })}
    </div>
  )
}
