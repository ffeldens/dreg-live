import type { MetadataRoute } from 'next'
import { siteBase } from '@/lib/aeo/premium/config'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'

/** So a LP publica. Demais rotas (/, /live, /admin, relatorios) ficam fora de proposito. Veja-IA: a LP e a raiz. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lp = getBrand().id === 'vejaia' ? `${siteBase()}/` : `${siteBase()}/aeo-geo`
  return [
    { url: lp, changeFrequency: 'monthly', priority: 1 },
    ...(monitorEnabled() ? [{ url: `${siteBase()}/aeo-geo/monitor`, changeFrequency: 'monthly' as const, priority: 0.8 }] : []),
  ]
}
