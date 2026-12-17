import { describe, expect, it } from 'vitest'
import { CASOS } from './exemplo'

const texto = (c: unknown) => JSON.stringify(c)
// Marcas reais que NAO podem aparecer nos casos anonimizados (varejo e bancos).
const REAIS = /\b(c&a|cea\.com|cea|renner|riachuelo|nubank|nu\b|inter\.co|banco inter|c6|picpay|zara)\b/i

describe('/exemplo: 3 casos reais', () => {
  it('tem os 3 mercados, com rotulagem honesta', () => {
    expect(CASOS.map((c) => c.id)).toEqual(['consultoria', 'varejo', 'bancos'])
    expect(CASOS[0]!.label).toBe('Relatório real de dezembro/2026; concorrentes anonimizados')
    expect(CASOS[1]!.label).toBe('Relatório real; todas as marcas anonimizadas')
    expect(CASOS[2]!.label).toBe('Relatório real; todas as marcas anonimizadas')
  })
  it('varejo e bancos: nenhuma marca real, nem em citacao', () => {
    for (const c of CASOS.filter((x) => x.id !== 'consultoria')) expect(texto(c)).not.toMatch(REAIS)
  })
  it('consultoria: so a ancora (MudAcao) e nomeada; concorrentes viram A/B/C', () => {
    const t = texto(CASOS[0])
    expect(t).not.toMatch(/culturanapratica|cnp|walking|taig[ée]ta/i)
    expect(CASOS[0]!.overall.map((o) => o.label)).toEqual(['MudAção', 'Concorrente A', 'Concorrente B', 'Concorrente C'])
  })
  it('numeros coerentes: citacoes <= total e pct bate com o calculo', () => {
    for (const c of CASOS) for (const o of [...c.overall, ...c.perEngine.flatMap((p) => p.rows)]) {
      expect(o.mentioned).toBeLessThanOrEqual(o.total)
      expect(Math.abs(o.pct - Math.round((o.mentioned / o.total) * 100))).toBeLessThanOrEqual(1)
    }
  })
  it('sem travessao', () => {
    for (const c of CASOS) expect(texto(c)).not.toMatch(/[\u2013\u2014]/)
  })
})
