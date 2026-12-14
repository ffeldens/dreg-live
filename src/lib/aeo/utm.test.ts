import { describe, expect, it } from 'vitest'
import { applyReferrerFallback, channelFromReferrer, leadSourceFor, sanitizeReferrer, sanitizeUtm, sanitizeUtmSource } from './utm'

describe('sanitizeUtmSource', () => {
  it('lowercase e so [a-z0-9-]', () => expect(sanitizeUtmSource('LinkedIn')).toBe('linkedin'))
  it('troca caracteres invalidos por hifen e limpa as pontas', () => expect(sanitizeUtmSource(' Insta gram!! ')).toBe('insta-gram'))
  it('limita a 24 chars', () => expect(sanitizeUtmSource('a'.repeat(60))).toHaveLength(24))
  it('nao termina em hifen apos o corte', () => expect(sanitizeUtmSource('a'.repeat(23) + '-bbb')).toBe('a'.repeat(23)))
  it('nao-string vira vazio', () => { expect(sanitizeUtmSource(undefined)).toBe(''); expect(sanitizeUtmSource(42)).toBe('') })
  it('neutraliza injecao', () => expect(sanitizeUtmSource('<script>alert(1)</script>')).toBe('script-alert-1-script'))
})

describe('leadSourceFor', () => {
  it.each(['linkedin', 'instagram', 'blog', 'whatsapp', 'email', 'facebook', 'x', 'google-organico'])('canal conhecido %s', (c) => expect(leadSourceFor({ utm_source: c })).toBe(`aeo-geo-${c}`))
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

describe('sanitizeReferrer', () => {
  it('URL completa vira so hostname, sem www', () => expect(sanitizeReferrer('https://www.Instagram.com/p/abc?x=1')).toBe('instagram.com'))
  it('aceita hostname puro', () => expect(sanitizeReferrer('l.instagram.com')).toBe('l.instagram.com'))
  it('limita a 64 chars', () => expect(sanitizeReferrer(`https://${'a'.repeat(100)}.com`).length).toBeLessThanOrEqual(64))
  it('lixo e nao-string viram vazio', () => {
    expect(sanitizeReferrer('')).toBe('')
    expect(sanitizeReferrer(undefined)).toBe('')
    expect(sanitizeReferrer(42)).toBe('')
    expect(sanitizeReferrer('http://')).toBe('')
  })
  it('neutraliza injecao', () => expect(sanitizeReferrer('<script>alert(1)</script>')).not.toMatch(/[<>()]/))
  it('referrer sobrevive ao sanitizeUtm, utm_inferred do client e descartado', () => {
    expect(sanitizeUtm({ referrer: 'https://t.co/x', utm_inferred: true })).toEqual({ referrer: 't.co' })
  })
})

describe('channelFromReferrer', () => {
  it.each([
    ['linkedin.com', 'linkedin'], ['www.linkedin.com', 'linkedin'], ['lnkd.in', 'linkedin'],
    ['instagram.com', 'instagram'], ['l.instagram.com', 'instagram'],
    ['facebook.com', 'facebook'], ['l.facebook.com', 'facebook'],
    ['t.co', 'x'], ['x.com', 'x'], ['twitter.com', 'x'],
    ['wa.me', 'whatsapp'], ['web.whatsapp.com', 'whatsapp'],
    ['google.com', 'google-organico'], ['www.google.com.br', 'google-organico'], ['google.de', 'google-organico'],
  ])('%s -> %s', (host, ch) => expect(channelFromReferrer(host)).toBe(ch))
  it.each(['example.com', 'notlinkedin.com', 'linkedin.com.evil.io', 'googleusercontent.com', 'mudacao.com.br', ''])('%s nao e canal', (h) => expect(channelFromReferrer(h)).toBe(''))
})

describe('applyReferrerFallback', () => {
  it('sem utm_source e referrer conhecido: infere e marca', () => {
    const u = applyReferrerFallback({ referrer: 'instagram.com' })
    expect(u).toEqual({ referrer: 'instagram.com', utm_source: 'instagram', utm_inferred: true })
    expect(leadSourceFor(u)).toBe('aeo-geo-instagram')
  })
  it('google.com.br vira aeo-geo-google-organico', () => expect(leadSourceFor(applyReferrerFallback({ referrer: 'google.com.br' }))).toBe('aeo-geo-google-organico'))
  it('com utm_source nao infere, mesmo com referrer', () => {
    const u = applyReferrerFallback({ utm_source: 'whatsapp', referrer: 'instagram.com' })
    expect(u).toEqual({ utm_source: 'whatsapp', referrer: 'instagram.com' })
    expect(leadSourceFor(u)).toBe('aeo-geo-whatsapp')
  })
  it('referrer desconhecido: mantem referrer, origem aeo-geo, sem inferido', () => {
    const u = applyReferrerFallback({ referrer: 'example.com' })
    expect(u).toEqual({ referrer: 'example.com' })
    expect(leadSourceFor(u)).toBe('aeo-geo')
  })
  it('sem UTM e sem referrer: nada muda, origem aeo-geo', () => {
    expect(applyReferrerFallback({})).toEqual({})
    expect(leadSourceFor(applyReferrerFallback({}))).toBe('aeo-geo')
  })
})
