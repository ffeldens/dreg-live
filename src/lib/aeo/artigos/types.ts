export interface Artigo {
  /** Segmento da URL: /artigos/<slug>. */
  slug: string
  /** H1 da pagina (o titulo e tirado do corpo, a pagina o renderiza). */
  title: string
  /** <title> e og:title (curto, ate ~60 caracteres). */
  metaTitle: string
  /** meta description e resumo da listagem. */
  description: string
  /** ISO AAAA-MM-DD. */
  datePublished: string
  /** ISO AAAA-MM-DD. Alimenta o lastmod do sitemap e o dateModified do JSON-LD. */
  dateModified: string
  /** Corpo em Markdown, sem o H1. Links internos em caminho relativo ("/", "/artigos/<slug>", "/aeo-geo/monitor"). */
  markdown: string
}
