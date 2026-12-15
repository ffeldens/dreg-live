import type { MetadataRoute } from 'next'
import { AI_CRAWLERS, SEARCH_BOTS } from '@/lib/aeo/analyze'
import { getBrand } from '@/lib/aeo/brand'
import { siteBase } from '@/lib/aeo/premium/config'

/**
 * Lista de permissao: so a LP /aeo-geo e os arquivos para IA/SEO sao rastreaveis. O resto do dominio
 * (app de palco, painel, APIs) nao e citado aqui de proposito: "Disallow: /" cobre tudo sem expor caminhos.
 * Robos de busca de IA e buscadores recebem as mesmas regras (grupo proprio, como exigem os robots.txt);
 * robos de treinamento nao sao nomeados.
 */
const allow = ['/aeo-geo', '/llms.txt', '/sitemap.xml', '/_next/static/']
const disallow = ['/', '/aeo-geo/r/', '/aeo-geo/m/', '/aeo-geo/premium/obrigado', '/aeo-geo/monitor/obrigado', '/api/']

// Veja-IA: dominio publico, coerente com o produto (que mede visibilidade em IAs), entao libera tudo, inclusive
// robos de treinamento. So ficam fora relatorios/portais com token, paginas de obrigado, admin e APIs.
const vejaiaDisallow = ['/aeo-geo/r/', '/aeo-geo/m/', '/aeo-geo/admin', '/aeo-geo/premium/obrigado', '/aeo-geo/monitor/obrigado', '/api/']

export default function robots(): MetadataRoute.Robots {
  if (getBrand().id === 'vejaia') {
    return {
      rules: [{ userAgent: ['*', ...AI_CRAWLERS], allow: '/', disallow: vejaiaDisallow }],
      sitemap: `${siteBase()}/sitemap.xml`,
    }
  }
  return {
    rules: [{ userAgent: ['*', ...SEARCH_BOTS], allow, disallow }],
    sitemap: `${siteBase()}/sitemap.xml`,
  }
}
