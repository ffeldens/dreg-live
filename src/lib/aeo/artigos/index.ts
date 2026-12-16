import { brandId } from '../brand'
import { siteBase } from '../premium/config'
import { ARTIGO_AEO_GEO } from './content/o-que-e-aeo-e-geo'
import { ARTIGO_COMO_IAS_ESCOLHEM } from './content/como-as-ias-escolhem-quais-marcas-citar'
import { ARTIGO_METODOLOGIA } from './content/como-a-veja-ia-mede-visibilidade-em-ia'
import { ARTIGO_FERRAMENTA_OU_AGENCIA } from './content/ferramenta-de-monitoramento-em-ia-ou-agencia-de-seo'
import type { Artigo } from './types'

export type { Artigo } from './types'

/**
 * Secao /artigos do vejaia.com.br. Ordem = mais recente primeiro; empate, a ordem do array.
 * Novo artigo: criar content/<slug>.ts e listar aqui.
 */
export const ARTIGOS: Artigo[] = [ARTIGO_FERRAMENTA_OU_AGENCIA, ARTIGO_AEO_GEO, ARTIGO_COMO_IAS_ESCOLHEM, ARTIGO_METODOLOGIA]

/** So a Veja-IA tem artigos: na marca salesclub toda rota /artigos responde 404. */
export const artigosEnabled = (): boolean => brandId() === 'vejaia'

export const getArtigo = (slug: string): Artigo | undefined => ARTIGOS.find((a) => a.slug === slug)

export const artigoPath = (slug: string) => `/artigos/${slug}`
export const artigoUrl = (slug: string) => `${siteBase()}${artigoPath(slug)}`
export const artigoMdUrl = (slug: string) => `${artigoUrl(slug)}.md`
export const artigosIndexUrl = () => `${siteBase()}/artigos`

/** Data mais recente entre os artigos (lastmod da listagem). */
export const artigosLastmod = (): string => ARTIGOS.map((a) => a.dateModified).sort().at(-1) ?? ''

/** lastmod fixo das paginas da Veja-IA que nao sao artigos: atualizar quando o conteudo da LP/Monitor mudar. */
export const VEJAIA_LP_LASTMOD = '2026-12-15'
export const VEJAIA_MONITOR_LASTMOD = '2026-12-15'

/** Markdown do espelho .md: titulo, corpo com links absolutos, e rodape de fonte. */
export function artigoMarkdownMirror(a: Artigo): string {
  const base = siteBase()
  const body = a.markdown.replace(/\]\((\/[^)\s]*)\)/g, (_m, p: string) => `](${base}${p === '/' ? '/' : p})`)
  return `# ${a.title}\n\n${body.trim()}\n\n---\n\nFonte: ${artigoUrl(a.slug)} (publicado em ${a.datePublished}, atualizado em ${a.dateModified}).\n`
}
