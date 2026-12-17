import { existsSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sitemap from '@/app/sitemap'
import { GET as llms } from '@/app/llms.txt/route'
import { GET as mdRoute } from '@/app/artigos/[slug]/md/route'
import { Markdown } from '@/components/artigos/Markdown'
import { ARTIGOS, artigoMarkdownMirror, artigosEnabled, getArtigo } from './index'
import { extractFaq, internalLinks, parseMarkdown } from './markdown'

// O vitest compila TSX com o runtime classico (o Next usa o automatico): expor React evita 'React is not defined'.
;(globalThis as { React?: typeof React }).React = React

afterEach(() => {
  delete process.env.BRAND
  delete process.env.NEXT_PUBLIC_SITE_URL
  delete process.env.AEO_MONITOR_ENABLED
})

const DASH = /[—–]/
const SRC = path.resolve(__dirname, '../../..')
const ctx = (slug: string) => ({ params: Promise.resolve({ slug }) })

describe('artigos: conteudo', () => {
  it('slugs unicos, datas ISO e sem travessao em nenhum campo nem no corpo', () => {
    expect(new Set(ARTIGOS.map((a) => a.slug)).size).toBe(ARTIGOS.length)
    for (const a of ARTIGOS) {
      expect(a.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(a.dateModified >= a.datePublished).toBe(true)
      expect(a.metaTitle.length).toBeLessThanOrEqual(65)
      expect(a.description.length).toBeLessThanOrEqual(170)
      for (const f of [a.slug, a.title, a.metaTitle, a.description, a.markdown]) expect(f).not.toMatch(DASH)
    }
  })

  it('todo link interno aponta para uma rota real (raiz, listagem, artigo existente ou Monitor)', () => {
    const known = new Set(['/', '/artigos', '/aeo-geo/monitor', ...ARTIGOS.map((a) => `/artigos/${a.slug}`)])
    expect(existsSync(path.join(SRC, 'app/aeo-geo/page.tsx'))).toBe(true)
    expect(existsSync(path.join(SRC, 'app/aeo-geo/monitor/page.tsx'))).toBe(true)
    expect(existsSync(path.join(SRC, 'app/artigos/page.tsx'))).toBe(true)
    expect(existsSync(path.join(SRC, 'app/artigos/[slug]/page.tsx'))).toBe(true)
    for (const a of ARTIGOS) {
      const links = internalLinks(a.markdown)
      expect(links.length).toBeGreaterThan(0)
      for (const l of links) expect(known.has(l), `${a.slug}: ${l}`).toBe(true)
      expect(a.markdown).not.toMatch(/\]\(https?:\/\/(www\.)?vejaia\.com\.br/)
    }
  })

  it('o artigo 1 aponta para o artigo 2 (link provisorio resolvido)', () => {
    expect(internalLinks(getArtigo('o-que-e-aeo-e-geo')!.markdown)).toContain('/artigos/como-as-ias-escolhem-quais-marcas-citar')
  })

  it('FAQ extraida de cada artigo (5 ou mais perguntas) e HTML renderizado sem travessao', () => {
    for (const a of ARTIGOS) {
      const blocks = parseMarkdown(a.markdown)
      const faq = extractFaq(blocks)
      expect(faq.length).toBeGreaterThanOrEqual(5)
      for (const f of faq) { expect(f.q.endsWith('?')).toBe(true); expect(f.a.length).toBeGreaterThan(20) }
      const html = renderToStaticMarkup(createElement(Markdown, { blocks }))
      expect(html).not.toMatch(DASH)
      expect(html).not.toContain('**')
      expect(html).toContain('<h2')
    }
  })

  it('tabela do artigo 1 vira <table> com cabecalho', () => {
    const html = renderToStaticMarkup(createElement(Markdown, { blocks: parseMarkdown(getArtigo('o-que-e-aeo-e-geo')!.markdown) }))
    expect(html).toContain('<table')
    expect(html).toContain('<th')
    expect(html).toContain('Mecanismos de resposta')
  })

  it('espelho .md: links absolutos, titulo e fonte', () => {
    process.env.BRAND = 'vejaia'
    const a = getArtigo('o-que-e-aeo-e-geo')!
    const md = artigoMarkdownMirror(a)
    expect(md.startsWith(`# ${a.title}\n`)).toBe(true)
    expect(md).toContain('](https://vejaia.com.br/artigos/como-as-ias-escolhem-quais-marcas-citar)')
    expect(md).toContain('[vejaia.com.br](https://vejaia.com.br/)')
    expect(md).not.toMatch(/\]\(\//)
    expect(md).not.toMatch(DASH)
  })
})

describe('artigos: so na marca vejaia', () => {
  it('salesclub: desligado, rota .md responde 404 e llms.txt nao cita artigos', async () => {
    expect(artigosEnabled()).toBe(false)
    const r = await mdRoute(new Request('https://x/artigos/o-que-e-aeo-e-geo/md'), ctx('o-que-e-aeo-e-geo'))
    expect(r.status).toBe(404)
    expect(await llms().text()).not.toContain('Artigos')
  })

  it('vejaia: .md serve markdown com canonical; slug inexistente 404', async () => {
    process.env.BRAND = 'vejaia'
    const r = await mdRoute(new Request('https://x'), ctx('o-que-e-aeo-e-geo'))
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toContain('text/markdown')
    expect(r.headers.get('link')).toContain('https://vejaia.com.br/artigos/o-que-e-aeo-e-geo')
    expect((await r.text()).startsWith('# O que é AEO e GEO')).toBe(true)
    expect((await mdRoute(new Request('https://x'), ctx('nao-existe'))).status).toBe(404)
  })

  it('vejaia: llms.txt lista os artigos, sem travessao', async () => {
    process.env.BRAND = 'vejaia'
    const t = await llms().text()
    expect(t).toContain('## Artigos')
    for (const a of ARTIGOS) expect(t).toContain(`https://vejaia.com.br/artigos/${a.slug}`)
    expect(t).not.toMatch(DASH)
  })

  it('sitemap vejaia: LP, exemplo, listagem e artigos, todos com lastmod; salesclub continua sem lastmod nem artigos', () => {
    process.env.AEO_MONITOR_ENABLED = '1'
    const sc = sitemap()
    expect(sc.every((s) => s.lastModified === undefined)).toBe(true)
    expect(sc.map((s) => s.url)).toEqual(['https://diagnostico.mudacao.com.br/aeo-geo', 'https://diagnostico.mudacao.com.br/aeo-geo/monitor'])
    process.env.BRAND = 'vejaia'
    const vj = sitemap()
    const urls = vj.map((s) => s.url)
    expect(urls).toEqual([
      'https://vejaia.com.br/', 'https://vejaia.com.br/exemplo', 'https://vejaia.com.br/aeo-geo/monitor', 'https://vejaia.com.br/artigos',
      ...ARTIGOS.map((a) => `https://vejaia.com.br/artigos/${a.slug}`),
    ])
    for (const s of vj) expect(String(s.lastModified)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
