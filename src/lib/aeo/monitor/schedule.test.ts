import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { addMonthsUtc, advanceNextRun, isDue } from './schedule'
import { MONITOR_PRICE_CENTS, monthlyCents } from './config'

const d = (s: string) => new Date(s)

describe('agenda da re-medicao', () => {
  it('soma 1 mes e limita ao ultimo dia (31/jan -> 28/fev)', () => {
    expect(addMonthsUtc(d('2027-01-31T11:00:00Z'), 1).toISOString()).toBe('2027-02-28T11:00:00.000Z')
    expect(addMonthsUtc(d('2026-12-11T11:00:00Z'), 1).toISOString()).toBe('2027-01-11T11:00:00.000Z')
    expect(addMonthsUtc(d('2028-01-31T00:00:00Z'), 1).toISOString()).toBe('2028-02-29T00:00:00.000Z')
  })
  it('avanca a partir da data prevista, nao de agora', () => {
    expect(advanceNextRun(d('2027-01-11T11:00:00Z'), d('2027-01-11T14:00:00Z')).toISOString()).toBe('2027-02-11T11:00:00.000Z')
  })
  it('cron parado por meses: pula os perdidos em vez de rodar em rajada', () => {
    expect(advanceNextRun(d('2027-01-11T11:00:00Z'), d('2027-04-20T00:00:00Z')).toISOString()).toBe('2027-05-11T11:00:00.000Z')
  })
  it('so roda ativa, vencida e sem fim agendado', () => {
    const now = d('2027-01-11T12:00:00Z')
    const base = { status: 'active' as const, next_run_at: '2027-01-11T11:00:00Z', cancel_at: null }
    expect(isDue(base, now)).toBe(true)
    expect(isDue({ ...base, next_run_at: '2027-01-11T13:00:00Z' }, now)).toBe(false)
    expect(isDue({ ...base, status: 'past_due' }, now)).toBe(false)
    expect(isDue({ ...base, status: 'canceled' }, now)).toBe(false)
    expect(isDue({ ...base, next_run_at: null }, now)).toBe(false)
    expect(isDue({ ...base, cancel_at: '2027-01-11T10:00:00Z' }, now)).toBe(false) // acaba no proprio ciclo
    expect(isDue({ ...base, cancel_at: '2027-06-01T00:00:00Z' }, now)).toBe(true) // fim so bem depois
  })
  it('plano mensal custa 19700 e o anual reservado vira valor mensal', () => {
    expect(MONITOR_PRICE_CENTS).toBe(19700)
    expect(monthlyCents({ plan_interval: 'month', price_cents: 19700 })).toBe(19700)
    expect(monthlyCents({ plan_interval: 'year', price_cents: 120000 })).toBe(10000)
  })
})
