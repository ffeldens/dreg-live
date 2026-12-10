import { describe, expect, it } from 'vitest'
import { CHECKS, scoreSite, trainingPolicy } from './scoring'
import { SEARCH_BOTS, TRAINING_BOTS, type SiteAnalysis, type CrawlerName } from './analyze'

function site(blocked: string[]): SiteAnalysis {
  const crawlers = Object.fromEntries(
    [...SEARCH_BOTS, ...TRAINING_BOTS].map((b) => [b, blocked.includes(b) ? 'blocked' : 'allowed']),
  ) as Record<CrawlerName, 'allowed' | 'blocked'>
  return {
    input: 'x.com.br', host: 'x.com.br', reachable: true, https: true, wwwCoherent: true,
    robots: { found: true, crawlers }, llmsTxt: true, llmsFullTxt: true, sitemap: true,
    home: {
      title: 'Titulo com tamanho adequado ok', titleLength: 30, metaDescription: 'm', metaDescriptionLength: 100,
      canonical: 'x', noindex: false, h1Count: 1, jsonLdTypes: ['Organization', 'WebSite', 'Service'],
      hasSameAs: true, sameAsCount: 2, wordCount: 500, hasFaqSection: true,
    },
  }
}

describe('taxonomia de robos', () => {
  it('bloquear robos de treinamento nao muda a nota', () => {
    const a = scoreSite(site([]))
    const b = scoreSite(site([...TRAINING_BOTS]))
    expect(b.scores).toEqual(a.scores)
    expect(b.scores.GEO).toBe(100)
  })
  it('bloquear OAI-SearchBot penaliza e GPTBot nao', () => {
    expect(scoreSite(site(['OAI-SearchBot'])).scores.GEO).toBeLessThan(100)
    expect(scoreSite(site(['GPTBot'])).scores.GEO).toBe(100)
  })
  it('nenhum check de nota usa robo de treinamento', () => {
    for (const c of CHECKS) for (const t of TRAINING_BOTS) expect(c.id).not.toBe(`crawler:${t}`)
  })
  it('politica de treinamento lista os robos', () => {
    const rows = trainingPolicy(site(['GPTBot']))
    expect(rows.find((r) => r.bot === 'GPTBot')!.blocked).toBe(true)
    expect(rows.find((r) => r.bot === 'CCBot')!.blocked).toBe(false)
  })
  it('dicas nao mandam liberar GPTBot', () => {
    for (const c of CHECKS) expect(c.tip).not.toMatch(/GPTBot(?!\w)/)
  })
})
