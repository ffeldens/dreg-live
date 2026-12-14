import { afterEach, describe, expect, it, vi } from 'vitest'
import { META_PIXEL_ID, pixelSnippet, trackMeta } from './meta-pixel'

afterEach(() => { vi.unstubAllGlobals() })

describe('meta-pixel', () => {
  it('usa o pixel do Sales Club (fallback do novosite)', () => {
    expect(META_PIXEL_ID).toMatch(/^\d{6,20}$/)
  })
  it('snippet inicia o pixel e conta PageView', () => {
    const s = pixelSnippet('123456')
    expect(s).toContain("fbq('init', '123456')")
    expect(s).toContain("fbq('track', 'PageView')")
  })
  it('trackMeta chama fbq com evento padrao', () => {
    const fbq = vi.fn()
    vi.stubGlobal('window', { fbq })
    trackMeta('Lead')
    trackMeta('InitiateCheckout', { currency: 'BRL' })
    expect(fbq).toHaveBeenNthCalledWith(1, 'track', 'Lead')
    expect(fbq).toHaveBeenNthCalledWith(2, 'track', 'InitiateCheckout', { currency: 'BRL' })
  })
  it('trackMeta e no-op sem fbq ou sem window', () => {
    expect(() => trackMeta('Lead')).not.toThrow()
    vi.stubGlobal('window', {})
    expect(() => trackMeta('Lead')).not.toThrow()
  })
  it('trackMeta engole erro do fbq', () => {
    vi.stubGlobal('window', { fbq: () => { throw new Error('x') } })
    expect(() => trackMeta('Lead')).not.toThrow()
  })
})
