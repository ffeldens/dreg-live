import { artigoMarkdownMirror, artigoUrl, artigosEnabled, getArtigo } from '@/lib/aeo/artigos'

export const runtime = 'nodejs'

/** Espelho Markdown do artigo (GET /artigos/<slug>.md, via rewrite da Veja-IA). Fora da Veja-IA: 404. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const a = artigosEnabled() ? getArtigo((await params).slug) : undefined
  if (!a) return new Response('Não encontrado', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  return new Response(artigoMarkdownMirror(a), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      // A versao canonica e a pagina HTML; o espelho existe para leitura por IAs e ferramentas.
      Link: `<${artigoUrl(a.slug)}>; rel="canonical"`,
    },
  })
}
