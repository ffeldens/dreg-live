import type { MetadataRoute } from 'next'
import { SEARCH_BOTS } from '@/lib/aeo/analyze'
import { siteBase } from '@/lib/aeo/premium/config'

/**
 * Lista de permissao: so a LP /aeo-geo e os arquivos para IA/SEO sao rastreaveis. O resto do dominio
 * (app de palco, painel, APIs) nao e citado aqui de proposito: "Disallow: /" cobre tudo sem expor caminhos.
 * Robos de busca de IA e buscadores recebem as mesmas regras (grupo proprio, como exigem os robots.txt);
 * robos de treinamento nao sao nomeados.
 */
const allow = ['/aeo-geo', '/llms.txt', '/sitemap.xml', '/_next/static/']
const disallow = ['/', '/aeo-geo/r/', '/aeo-geo/m/', '/aeo-geo/premium/obrigado', '/aeo-geo/monitor/obrigado', '/api/']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: ['*', ...SEARCH_BOTS], allow, disallow }],
    sitemap: `${siteBase()}/sitemap.xml`,
  }
}
