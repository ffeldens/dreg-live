import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { brandId, chartColors, colorMap, getBrand, lgpdText, logoImgHtml, pal } from './brand'
import { leadSourceFor } from './utm'

vi.mock('server-only', () => ({}))

const ORIGINAL = { BRAND: process.env.BRAND, PUBLIC: process.env.NEXT_PUBLIC_BRAND }
afterEach(() => {
  for (const [k, v] of [['BRAND', ORIGINAL.BRAND], ['NEXT_PUBLIC_BRAND', ORIGINAL.PUBLIC]] as const) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
})

describe('selecao da marca', () => {
  it('sem BRAND, vazio ou desconhecido: salesclub (padrao)', () => {
    delete process.env.BRAND
    delete process.env.NEXT_PUBLIC_BRAND
    expect(brandId()).toBe('salesclub')
    for (const v of ['', 'salesclub', 'outra', 'SALESCLUB']) {
      process.env.BRAND = v
      expect(brandId()).toBe('salesclub')
    }
  })
  it('BRAND=vejaia (qualquer caixa) ou NEXT_PUBLIC_BRAND=vejaia (espelho do cliente)', () => {
    process.env.BRAND = ' VejaIA '
    expect(brandId()).toBe('vejaia')
    delete process.env.BRAND
    process.env.NEXT_PUBLIC_BRAND = 'vejaia'
    expect(brandId()).toBe('vejaia')
  })
  it('pal e colorMap leem a marca ativa a cada acesso', () => {
    const c = colorMap({ bg: 'ink', accent: 'brand' })
    delete process.env.BRAND
    expect([pal.ink, pal.brand, c.bg, c.accent]).toEqual(['#0C0C0C', '#AF0002', '#0C0C0C', '#AF0002'])
    process.env.BRAND = 'vejaia'
    expect([pal.ink, pal.brand, c.bg, c.accent]).toEqual(['#141329', '#6338DF', '#141329', '#6338DF'])
    expect(chartColors()).toHaveLength(4)
    expect(new Set(chartColors()).size).toBe(4)
  })
})

describe('salesclub (padrao): valores historicos preservados', () => {
  const b = getBrand('salesclub')
  it('identidade, remetente, CNPJ, pixel e leads', () => {
    expect(b).toMatchObject({
      name: 'Sales Club', siteUrl: 'https://salesclub.com.br', email: 'contato@salesclub.com.br', cnpj: '42.839.048/0001-38',
      from: 'Sales Club <diagnostico@mudacao.com.br>', reportCc: 'felipe@feldens.com', defaultBase: 'https://diagnostico.mudacao.com.br',
      pixelFallbackId: '3787907997992821', partnership: null, assets: null,
    })
    expect(b.leads).toEqual({ postToSite: true, sourcePrefix: 'aeo-geo', tag: null })
    expect(logoImgHtml('https://x', b)).toBe('')
  })
  it('LGPD e origem de lead identicas as anteriores', () => {
    delete process.env.BRAND
    expect(lgpdText('este relatório')).toBe('Autorizo o Sales Club a entrar em contato comigo sobre este relatório, conforme a LGPD.')
    expect(lgpdText('este serviço')).toBe('Autorizo o Sales Club a entrar em contato comigo sobre este serviço, conforme a LGPD.')
    expect(leadSourceFor({ utm_source: 'whatsapp' })).toBe('aeo-geo-whatsapp')
    expect(leadSourceFor({ utm_source: 'xyz' })).toBe('aeo-geo')
    expect(leadSourceFor(undefined)).toBe('aeo-geo')
  })
})

describe('vejaia', () => {
  const b = getBrand('vejaia')
  it('identidade do kit, CNPJ da MudAcao, remetente provisorio e leads so no Supabase', () => {
    expect(b).toMatchObject({
      name: 'Veja-IA', siteUrl: 'https://vejaia.com.br', defaultBase: 'https://vejaia.com.br',
      legalName: 'MUDACAO CAPACITACAO LTDA', cnpj: '61.088.401/0001-30',
      from: 'Veja-IA <diagnostico@mudacao.com.br>', pixelFallbackId: '',
      partnership: 'Veja-IA é uma solução MudAção + Sales Club.',
    })
    expect(b.cnpj).not.toMatch(/TODO/)
    expect(b.leads).toEqual({ postToSite: false, sourcePrefix: 'veja-ia', tag: 'vejaia' })
  })
  it('paleta traz os tokens do kit v01', () => {
    expect(b.palette).toMatchObject({ ink: '#141329', brand: '#6338DF', teal: '#CCF882', paper: '#F4F1FC' })
  })
  it('LGPD nomeia a MudAcao como controladora; origem veja-ia[-canal]', () => {
    process.env.BRAND = 'vejaia'
    expect(lgpdText('este relatório')).toBe('Autorizo a MudAção, controladora dos dados da Veja-IA, a entrar em contato comigo sobre este relatório, conforme a LGPD.')
    expect(leadSourceFor({ utm_source: 'whatsapp' }, b.leads.sourcePrefix)).toBe('veja-ia-whatsapp')
    expect(leadSourceFor({ utm_source: 'xyz' }, b.leads.sourcePrefix)).toBe('veja-ia')
  })
  it('logo em e-mail e relatorio: PNG branco absoluto no dominio da marca', () => {
    expect(logoImgHtml('https://vejaia.com.br', b)).toContain('src="https://vejaia.com.br/brand/vejaia/logo-monocromatico-branco.png"')
  })
  it('assets citados existem em public/brand/vejaia', () => {
    for (const path of Object.values(b.assets!)) expect(() => readFileSync(`public${path}`)).not.toThrow()
  })
})

describe('tokens CSS (globals.css) acompanham a paleta do modulo', () => {
  const css = readFileSync('src/app/globals.css', 'utf8')
  const triplet = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')
  const block = (sel: string) => css.slice(css.indexOf(sel)).split('}')[0]!
  const KEYS = ['ink', 'card', 'line', 'mute', 'brand', 'vivid', 'hover', 'wine', 'paper', 'pure', 'cool', 'teal'] as const
  it.each([['salesclub', ':root {'], ['vejaia', "html[data-brand='vejaia'] {"]] as const)('%s', (id, sel) => {
    const blk = block(sel)
    for (const k of KEYS) expect(blk).toContain(`--c-${k}: ${triplet(getBrand(id).palette[k])};`)
  })
})
