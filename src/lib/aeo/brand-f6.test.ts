import { afterEach, describe, expect, it } from 'vitest'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import { GET as llms } from '@/app/llms.txt/route'
import { AI_CRAWLERS } from './analyze'

afterEach(() => {
  delete process.env.BRAND
  delete process.env.NEXT_PUBLIC_SITE_URL
})

describe('F6: SEO e GEO por marca', () => {
  it('salesclub: robots e sitemap historicos (lista de permissao so da LP /aeo-geo)', () => {
    const r = robots()
    const rule = (Array.isArray(r.rules) ? r.rules[0] : r.rules) as { allow: string[]; disallow: string[]; userAgent: string[] }
    expect(rule.disallow).toContain('/')
    expect(rule.allow).toContain('/aeo-geo')
    expect(rule.userAgent).not.toContain('GPTBot')
    expect(r.sitemap).toBe('https://diagnostico.mudacao.com.br/sitemap.xml')
    expect(sitemap()[0]?.url).toBe('https://diagnostico.mudacao.com.br/aeo-geo')
  })

  it('vejaia: libera o crawl (inclusive robos de IA e de treinamento) e aponta o sitemap proprio', () => {
    process.env.BRAND = 'vejaia'
    const r = robots()
    const rule = (Array.isArray(r.rules) ? r.rules[0] : r.rules) as { allow: string; disallow: string[]; userAgent: string[] }
    expect(rule.allow).toBe('/')
    expect(rule.disallow).not.toContain('/')
    for (const bot of AI_CRAWLERS) expect(rule.userAgent).toContain(bot)
    expect(rule.userAgent).toContain('GPTBot')
    expect(rule.disallow).toContain('/aeo-geo/r/')
    expect(r.sitemap).toBe('https://vejaia.com.br/sitemap.xml')
  })

  it('vejaia: sitemap no dominio proprio, LP na raiz', () => {
    process.env.BRAND = 'vejaia'
    const urls = sitemap().map((s) => s.url)
    expect(urls[0]).toBe('https://vejaia.com.br/')
    expect(urls.every((u) => u.startsWith('https://vejaia.com.br'))).toBe(true)
  })

  it('vejaia: llms.txt aponta a LP na raiz do dominio novo', async () => {
    process.env.BRAND = 'vejaia'
    const t = await llms().text()
    expect(t).toContain('](https://vejaia.com.br/)')
    expect(t).not.toContain('salesclub.com.br/aeo-geo')
  })
})
