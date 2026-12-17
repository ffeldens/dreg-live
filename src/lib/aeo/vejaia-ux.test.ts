import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import AeoGeoPage from '@/app/aeo-geo/page'
import ExemploPage from '@/app/exemplo/page'
import { premiumAnchor } from './lp/vejaia'
import { POST as leadPost } from '@/app/api/aeo-geo/route'

const KEYS = ['BRAND', 'NEXT_PUBLIC_BRAND', 'AEO_PREMIUM_ENABLED', 'AEO_MONITOR_ENABLED', 'AEO_PROMO_CODES'] as const
const saved: Record<string, string | undefined> = {}
beforeEach(() => { for (const k of KEYS) saved[k] = process.env[k]; process.env.AEO_PREMIUM_ENABLED = '1'; process.env.AEO_MONITOR_ENABLED = '1' })
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k] } })

const html = (el: unknown) => renderToStaticMarkup(el as never)

describe('LP Veja-IA: conversao (so BRAND=vejaia)', () => {
  it('salesclub: LP historica, sem nenhum elemento novo; /exemplo responde 404', () => {
    delete process.env.BRAND
    const h = html(AeoGeoPage())
    for (const x of ['vj-display', 'Ver minha visibilidade', 'SALESCLUBE', 'Garantia de 7 dias', 'Teste grátis</a>', '/exemplo']) expect(h).not.toContain(x)
    expect(h).toContain('Fazer o teste grátis')
    expect(() => ExemploPage()).toThrow()
  })
  it('vejaia: heroi com form em 2 etapas, planos lado a lado, ancora, garantia, logos e sem travessao', () => {
    process.env.BRAND = 'vejaia'
    process.env.AEO_PROMO_CODES = 'SALESCLUBE:4700'
    const h = html(AeoGeoPage())
    for (const x of ['Ver minha visibilidade', '1 de 2', 'uma solução MudAção + Sales Club', 'R$ 47', 'R$ 99', 'SALESCLUBE', 'Garantia de 7 dias: não gostou, devolvemos.', 'Dois relatórios avulsos custam R$ 198', '/exemplo', 'salesclub-logo.svg']) expect(h).toContain(x)
    expect(h).not.toContain('Seu WhatsApp') // WhatsApp so na etapa 2
    expect(h).not.toMatch(/[\u2013\u2014]/)
  })
  it('ancora some quando o codigo nao esta configurado (nunca mostra preco que nao existe)', () => {
    process.env.BRAND = 'vejaia'
    delete process.env.AEO_PROMO_CODES
    const prev = process.env.AEO_PROMO_CODE; delete process.env.AEO_PROMO_CODE
    expect(premiumAnchor()).toBeNull()
    process.env.AEO_PROMO_CODES = 'SALESCLUBE:4700'
    expect(premiumAnchor()).toEqual({ full: 'R$ 99', promo: 'R$ 47', code: 'SALESCLUBE' })
    if (prev !== undefined) process.env.AEO_PROMO_CODE = prev
  })
  it('/exemplo (vejaia): relatorio real anonimizado, sem nome de concorrente real e sem travessao', () => {
    process.env.BRAND = 'vejaia'
    const h = html(ExemploPage())
    expect(h).toContain('Relatório real de dezembro/2026; concorrentes anonimizados')
    expect(h).toContain('Relatório real; todas as marcas anonimizadas')
    for (const t of ['Mercado em vácuo', 'Visibilidade desigual', 'Disputa de posição', 'Grande varejista de moda', 'Banco digital âncora', 'MudAção']) expect(h).toContain(t)
    expect(h).toContain('Concorrente A')
    expect(h).toContain('href="/#teste"')
    expect(h.split('<footer')[0]).not.toMatch(/salesclub|Sales Club/i) // corpo do relatorio: concorrente so como "Concorrente A"
    expect(h).not.toMatch(/[\u2013\u2014]/)
  })
  it('API do teste gratis: WhatsApp vazio so passa na marca vejaia (salesclub continua obrigatorio)', async () => {
    const call = async (whatsapp: string) => {
      const res = await leadPost(new Request('http://x/api/aeo-geo', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}` },
        // URL invalida de proposito: a requisicao para na validacao das URLs, depois do schema, sem analisar nem enviar nada.
        body: JSON.stringify({ name: 'Teste', company: 'Acme', email: `t${Math.random().toString(36).slice(2)}@example.com`, whatsapp, siteUrl: 'localhost', competitorUrl: 'localhost', lgpd: true }),
      }))
      return ((await res.json()) as { error?: string }).error ?? ''
    }
    delete process.env.BRAND
    expect(await call('')).toMatch(/WhatsApp inválido/)
    process.env.BRAND = 'vejaia'
    expect(await call('')).not.toMatch(/WhatsApp/)
    expect(await call('123')).toMatch(/WhatsApp inválido/)
  })
})
