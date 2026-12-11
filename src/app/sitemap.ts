import type { MetadataRoute } from 'next'
import { siteBase } from '@/lib/aeo/premium/config'
import { monitorEnabled } from '@/lib/aeo/monitor/config'

/** So a LP publica. Demais rotas (/, /live, /admin, relatorios) ficam fora de proposito. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteBase()}/aeo-geo`, changeFrequency: 'monthly', priority: 1 },
    ...(monitorEnabled() ? [{ url: `${siteBase()}/aeo-geo/monitor`, changeFrequency: 'monthly' as const, priority: 0.8 }] : []),
  ]
}
