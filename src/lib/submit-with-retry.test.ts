import { describe, expect, it } from 'vitest'
import { isRetryableStatus, RETRY_DELAYS_MS } from './submit-with-retry'

describe('isRetryableStatus', () => {
  it('tenta de novo em 5xx, falha de rede (status 0) e 429 (rate limit)', () => {
    expect(isRetryableStatus(500)).toBe(true)
    expect(isRetryableStatus(502)).toBe(true)
    expect(isRetryableStatus(503)).toBe(true)
    expect(isRetryableStatus(0)).toBe(true)
    expect(isRetryableStatus(429)).toBe(true)
  })

  it('nao tenta de novo em erro de validacao/negocio (4xx, exceto 429)', () => {
    expect(isRetryableStatus(400)).toBe(false)
    expect(isRetryableStatus(401)).toBe(false)
    expect(isRetryableStatus(404)).toBe(false)
    expect(isRetryableStatus(409)).toBe(false)
  })
})

describe('RETRY_DELAYS_MS', () => {
  it('primeira tentativa imediata, depois backoff 2s/5s/10s', () => {
    expect(RETRY_DELAYS_MS).toEqual([0, 2000, 5000, 10000])
  })
})
