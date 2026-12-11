import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { buildSeries, compareRounds, isAhead } from './compare'
import { round } from './helpers.test-util'

const A = 'acme.com.br'
const R1 = 'rival.com.br'
const R2 = 'outro.com.br'
const mk = (at: string, c: number, r1: number, r2: number) =>
  round(at, [['client', 'Acme', A, c, c], ['c1', 'Rival', R1, r1, r1], ['c2', 'Outro', R2, r2, r2]])

describe('comparador de rodadas', () => {
  it('detecta concorrente que passou o cliente (estava atras, agora a frente)', () => {
    const c = compareRounds(mk('2026-12-11', 50, 30, 20), mk('2027-01-11', 30, 45, 25))
    expect(c.overtakes.map((o) => o.host)).toEqual([R1])
    expect(c.overtakes[0]).toMatchObject({ prevSharePct: 30, sharePct: 45, prevClientSharePct: 50, clientSharePct: 30 })
    expect(c.passed).toEqual([])
    expect(c.clientRank).toBe(2)
    expect(c.prevClientRank).toBe(1)
  })

  it('nao alerta se o concorrente ja estava a frente na rodada anterior', () => {
    const c = compareRounds(mk('2026-12-11', 20, 50, 30), mk('2027-01-11', 15, 55, 30))
    expect(c.overtakes).toEqual([])
  })

  it('nao alerta quando o cliente segue a frente, mesmo com queda', () => {
    const c = compareRounds(mk('2026-12-11', 60, 20, 20), mk('2027-01-11', 40, 35, 25))
    expect(c.overtakes).toEqual([])
    expect(c.deltas[0]).toMatchObject({ isClient: true, shareDelta: -20, trend: 'down' })
  })

  it('empate de share desempata por presenca; empate total nao e ultrapassagem', () => {
    expect(isAhead({ sharePct: 40, presencePct: 60 }, { sharePct: 40, presencePct: 50 })).toBe(true)
    expect(isAhead({ sharePct: 40, presencePct: 50 }, { sharePct: 40, presencePct: 50 })).toBe(false)
    const tie = compareRounds(mk('2026-12-11', 40, 30, 30), round('2027-01-11', [['client', 'Acme', A, 40, 40], ['c1', 'Rival', R1, 40, 40], ['c2', 'Outro', R2, 20, 20]]))
    expect(tie.overtakes).toEqual([])
  })

  it('registra quando o cliente passou um concorrente e calcula deltas e posicoes', () => {
    const c = compareRounds(mk('2026-12-11', 20, 50, 30), mk('2027-01-11', 55, 25, 20))
    expect(c.passed.map((o) => o.host).sort()).toEqual([R1, R2].sort())
    expect(c.deltas.find((d) => d.host === R1)).toMatchObject({ shareDelta: -25, trend: 'down', rank: 2, prevRank: 1 })
    expect(c.deltas.find((d) => d.isClient)).toMatchObject({ shareDelta: 35, trend: 'up', rank: 1, prevRank: 3 })
  })

  it('variacao de 0 e estavel; marca nova nao tem delta', () => {
    const c = compareRounds(round('2026-12-11', [['client', 'Acme', A, 50, 50], ['c1', 'Rival', R1, 50, 50]]), mk('2027-01-11', 50, 30, 20))
    expect(c.deltas[0]!.trend).toBe('flat')
    expect(c.deltas.find((d) => d.host === R2)).toMatchObject({ trend: 'new', shareDelta: null, prevRank: null })
    expect(c.overtakes).toEqual([])
  })

  it('primeira rodada: sem anterior, sem alerta', () => {
    const c = compareRounds(null, mk('2026-12-11', 50, 30, 20))
    expect(c).toMatchObject({ hasPrevious: false, overtakes: [], passed: [], prevClientRank: null })
  })

  it('casa marcas por dominio mesmo com www e caixa diferentes', () => {
    const prev = round('2026-12-11', [['client', 'Acme', 'www.Acme.com.br', 50, 50], ['c1', 'Rival', R1, 30, 30]])
    const c = compareRounds(prev, round('2027-01-11', [['client', 'Acme', A, 30, 30], ['c1', 'Rival', R1, 50, 50]]))
    expect(c.overtakes).toHaveLength(1)
  })

  it('serie por rodada para o grafico', () => {
    const s = buildSeries([mk('2026-12-11', 50, 30, 20), mk('2027-01-11', 30, 45, 25)])
    expect(s.brands.map((b) => b.host)).toEqual([A, R1, R2])
    expect(s.points.map((p) => p.share[A])).toEqual([50, 30])
    expect(s.points[1]!.share[R1]).toBe(45)
  })
})
