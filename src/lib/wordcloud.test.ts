import { describe, expect, it } from 'vitest'
import { buildWordCloud, shouldShowWordCloudFallback, WORDCLOUD_FALLBACK_THRESHOLD } from './wordcloud'

describe('shouldShowWordCloudFallback', () => {
  it('usa fallback com menos de 5 respostas abertas', () => {
    expect(shouldShowWordCloudFallback(0)).toBe(true)
    expect(shouldShowWordCloudFallback(4)).toBe(true)
    expect(shouldShowWordCloudFallback(WORDCLOUD_FALLBACK_THRESHOLD)).toBe(false)
    expect(shouldShowWordCloudFallback(10)).toBe(false)
  })
})

describe('buildWordCloud', () => {
  it('remove stopwords gerais e de dominio, incluindo "falta" mas mantendo o substantivo seguinte', () => {
    const terms = buildWordCloud([
      'falta processo bem definido no time comercial',
      'falta processo claro para negociação',
    ])
    const texts = terms.map((t) => t.text)
    expect(texts).not.toContain('falta')
    expect(texts).not.toContain('time')
    expect(texts).not.toContain('comercial')
    expect(texts).toContain('processo')
  })

  it('exige no minimo 2 ocorrencias para entrar na nuvem', () => {
    const terms = buildWordCloud(['crm quebrado', 'planilha desatualizada'])
    // 'crm' -> sinonimo canonico 'CRM', so 1 ocorrencia -> nao deve aparecer
    expect(terms.find((t) => t.text === 'CRM')).toBeUndefined()
  })

  it('agrupa sinonimos (lead/leads/prospect -> leads; crm/sistema/pipedrive/hubspot -> CRM)', () => {
    const terms = buildWordCloud([
      'falta gerar mais lead qualificado',
      'os leads chegam mas não fecham',
      'prospect não responde nunca',
      'o crm está sempre desatualizado',
      'ninguém atualiza o pipedrive direito',
    ])
    const leads = terms.find((t) => t.text === 'leads')
    expect(leads).toBeDefined()
    expect(leads!.count).toBe(3) // lead + leads + prospect

    const crm = terms.find((t) => t.text === 'CRM')
    expect(crm).toBeDefined()
    expect(crm!.count).toBe(2) // crm + pipedrive
  })

  it('preserva bigramas como uma unica expressao', () => {
    const terms = buildWordCloud([
      'nosso maior problema é a geração de leads no funil',
      'sem geração de leads a gente não cresce',
    ])
    const phrase = terms.find((t) => t.text === 'geração de leads')
    expect(phrase).toBeDefined()
    expect(phrase!.count).toBe(2)
  })

  it('calcula peso proporcional a raiz quadrada da frequencia', () => {
    const terms = buildWordCloud([
      'previsibilidade previsibilidade previsibilidade previsibilidade',
      'metas metas',
    ])
    const previsibilidade = terms.find((t) => t.text === 'previsibilidade')
    const metas = terms.find((t) => t.text === 'metas')
    expect(previsibilidade!.count).toBe(4)
    expect(metas!.count).toBe(2)
    expect(previsibilidade!.weight).toBeCloseTo(Math.sqrt(4))
    expect(metas!.weight).toBeCloseTo(Math.sqrt(2))
  })

  it('limita a no maximo 40 termos', () => {
    const words = Array.from({ length: 50 }, (_, i) => `termoexclusivo${i}`)
    const answers = words.map((w) => `${w} ${w}`) // cada palavra 2x, em respostas separadas -> 2 ocorrencias cada
    const terms = buildWordCloud(answers)
    expect(terms.length).toBeLessThanOrEqual(40)
  })
})
