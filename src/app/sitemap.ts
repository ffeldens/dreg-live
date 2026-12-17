import type { MetadataRoute } from 'next'
import { siteBase } from '@/lib/aeo/premium/config'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { ARTIGOS, artigosIndexUrl, artigosLastmod, artigoUrl, VEJAIA_LP_LASTMOD, VEJAIA_MONITOR_LASTMOD } from '@/lib/aeo/artigos'

/** So a LP publica. Demais rotas (/, /live, /admin, relatorios) ficam fora de proposito. Veja-IA: a LP e a raiz, mais /artigos, com lastmod. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (getBrand().id === 'vejaia') {
    return [
      { url: `${siteBase()}/`, lastModified: VEJAIA_LP_LASTMOD, changeFrequency: 'monthly', priority: 1 },
      { url: `${siteBase()}/exemplo`, lastModified: VEJAIA_LP_LASTMOD, changeFrequency: 'monthly', priority: 0.8 },
      ...(monitorEnabled() ? [{ url: `${siteBase()}/aeo-geo/monitor`, lastModified: VEJAIA_MONITOR_LASTMOD, changeFrequency: 'monthly' as const, priority: 0.8 }] : []),
      { url: artigosIndexUrl(), lastModified: artigosLastmod(), changeFrequency: 'weekly', priority: 0.7 },
      ...ARTIGOS.map((a) => ({ url: artigoUrl(a.slug), lastModified: a.dateModified, changeFrequency: 'monthly' as const, priority: 0.7 })),
    ]
  }
  const lp = `${siteBase()}/aeo-geo`
  return [
    { url: lp, changeFrequency: 'monthly', priority: 1 },
    ...(monitorEnabled() ? [{ url: `${siteBase()}/aeo-geo/monitor`, changeFrequency: 'monthly' as const, priority: 0.8 }] : []),
  ]
}
