import type { MetadataRoute } from 'next'
import { siteBase } from '@/lib/aeo/premium/config'

/** So a LP publica. Demais rotas (/, /live, /admin, relatorios) ficam fora de proposito. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${siteBase()}/aeo-geo`, changeFrequency: 'monthly', priority: 1 }]
}
