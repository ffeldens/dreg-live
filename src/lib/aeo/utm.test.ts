import { describe, expect, it } from 'vitest'
import { leadSourceFor, sanitizeUtm, sanitizeUtmSource } from './utm'

describe('sanitizeUtmSource', () => {
  it('lowercase e so [a-z0-9-]', () => expect(sanitizeUtmSource('LinkedIn')).toBe('linkedin'))
  it('troca caracteres invalidos por hifen e limpa as pontas', () => expect(sanitizeUtmSource(' Insta gram!! ')).toBe('insta-gram'))
  it('limita a 24 chars', () => expect(sanitizeUtmSource('a'.repeat(60))).toHaveLength(24))
  it('nao termina em hifen apos o corte', () => expect(sanitizeUtmSource('a'.repeat(23) + '-bbb')).toBe('a'.repeat(23)))
  it('nao-string vira vazio', () => { expect(sanitizeUtmSource(undefined)).toBe(''); expect(sanitizeUtmSource(42)).toBe('') })
  it('neutraliza injecao', () => expect(sanitizeUtmSource('<script>alert(1)</script>')).toBe('script-alert-1-script'))
})

describe('leadSourceFor', () => {
  it.each(['linkedin', 'instagram', 'blog'])('canal conhecido %s', (c) => expect(leadSourceFor({ utm_source: c })).toBe(`aeo-geo-${c}`))
  it('sanitiza antes de comparar', () => expect(leadSourceFor({ utm_source: 'LinkedIn' })).toBe('aeo-geo-linkedin'))
  it('sem utm cai em aeo-geo', () => { expect(leadSourceFor({})).toBe('aeo-geo'); expect(leadSourceFor(undefined)).toBe('aeo-geo') })
  it('utm_source vazio ou invalido cai em aeo-geo', () => { expect(leadSourceFor({ utm_source: '!!!' })).toBe('aeo-geo'); expect(leadSourceFor({ utm_source: '' })).toBe('aeo-geo') })
  it('canal desconhecido cai em aeo-geo (site oficial tem whitelist)', () => expect(leadSourceFor({ utm_source: 'tiktok' })).toBe('aeo-geo'))
})

describe('sanitizeUtm', () => {
  it('mantem so chaves validas', () => {
    expect(sanitizeUtm({ utm_source: 'LinkedIn', utm_medium: 'social', utm_campaign: 'aeo-geo', x: 1 })).toEqual({ utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'aeo-geo' })
  })
  it('lixo vira objeto vazio', () => { expect(sanitizeUtm(null)).toEqual({}); expect(sanitizeUtm('x')).toEqual({}) })
})
