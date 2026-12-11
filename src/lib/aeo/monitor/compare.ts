import type { RoundReport } from './types'

/** Linha do placar de uma marca em uma rodada. Marcas sao casadas por dominio entre rodadas. */
export interface BrandScore {
  host: string
  label: string
  isClient: boolean
  sharePct: number
  presencePct: number
}

export type Trend = 'up' | 'down' | 'flat' | 'new'

export interface BrandDelta extends BrandScore {
  rank: number
  prevRank: number | null
  prevSharePct: number | null
  shareDelta: number | null
  prevPresencePct: number | null
  presenceDelta: number | null
  trend: Trend
}

export interface Crossing {
  host: string
  label: string
  /** share atual / anterior do concorrente e do cliente */
  sharePct: number
  prevSharePct: number
  clientSharePct: number
  prevClientSharePct: number
}

export interface RoundComparison {
  hasPrevious: boolean
  deltas: BrandDelta[]
  /** concorrentes que passaram o cliente no placar geral nesta rodada (nao estavam a frente na anterior) */
  overtakes: Crossing[]
  /** concorrentes que o cliente passou nesta rodada */
  passed: Crossing[]
  clientRank: number
  prevClientRank: number | null
  totalBrands: number
}

const hostKey = (h: string) => h.toLowerCase().replace(/^www\./, '')

export function scoresOf(r: Pick<RoundReport, 'overall'>): BrandScore[] {
  return r.overall.map((o) => ({
    host: hostKey(o.host),
    label: o.label,
    isClient: o.key === 'client',
    sharePct: o.sharePct,
    presencePct: o.presencePct,
  }))
}

/** "a esta a frente de b": share of voice maior; empate desempata por presenca; empate total = ninguem a frente. */
export const isAhead = (a: Pick<BrandScore, 'sharePct' | 'presencePct'>, b: Pick<BrandScore, 'sharePct' | 'presencePct'>) =>
  a.sharePct > b.sharePct || (a.sharePct === b.sharePct && a.presencePct > b.presencePct)

/** Posicao = 1 + quantas marcas estao estritamente a frente. */
function rankOf(list: BrandScore[], s: BrandScore): number {
  return 1 + list.filter((o) => o !== s && isAhead(o, s)).length
}

const trendOf = (delta: number | null): Trend => (delta === null ? 'new' : delta >= 1 ? 'up' : delta <= -1 ? 'down' : 'flat')

export function compareRounds(prev: RoundReport | null, curr: RoundReport): RoundComparison {
  const now = scoresOf(curr)
  const before = prev ? scoresOf(prev) : null
  const prevByHost = new Map((before ?? []).map((s) => [s.host, s]))

  const deltas: BrandDelta[] = now.map((s) => {
    const p = prevByHost.get(s.host) ?? null
    const shareDelta = p ? s.sharePct - p.sharePct : null
    const presenceDelta = p ? s.presencePct - p.presencePct : null
    return {
      ...s,
      rank: rankOf(now, s),
      prevRank: p && before ? rankOf(before, p) : null,
      prevSharePct: p?.sharePct ?? null,
      shareDelta,
      prevPresencePct: p?.presencePct ?? null,
      presenceDelta,
      trend: trendOf(shareDelta),
    }
  })

  const client = now.find((s) => s.isClient)
  const prevClient = before?.find((s) => s.isClient)
  const overtakes: Crossing[] = []
  const passed: Crossing[] = []
  if (client && prevClient) {
    for (const rival of now.filter((s) => !s.isClient)) {
      const pr = prevByHost.get(rival.host)
      if (!pr) continue
      const crossing: Crossing = {
        host: rival.host, label: rival.label, sharePct: rival.sharePct, prevSharePct: pr.sharePct,
        clientSharePct: client.sharePct, prevClientSharePct: prevClient.sharePct,
      }
      if (isAhead(rival, client) && !isAhead(pr, prevClient)) overtakes.push(crossing)
      else if (isAhead(client, rival) && !isAhead(prevClient, pr)) passed.push(crossing)
    }
  }
  return {
    hasPrevious: !!prev,
    deltas,
    overtakes,
    passed,
    clientRank: client ? rankOf(now, client) : 0,
    prevClientRank: prevClient && before ? rankOf(before, prevClient) : null,
    totalBrands: now.length,
  }
}

// ------------------------------------------------------------- serie para a pagina de evolucao

export interface SeriesBrand {
  host: string
  label: string
  isClient: boolean
}
export interface SeriesPoint {
  at: string
  /** share of voice por dominio; ausente = marca nao existia na rodada */
  share: Record<string, number>
  presence: Record<string, number>
}

/** Rodadas (mais antiga primeiro) viram uma serie por marca. Marcas = as da rodada mais recente. */
export function buildSeries(rounds: RoundReport[]): { brands: SeriesBrand[]; points: SeriesPoint[] } {
  const last = rounds.at(-1)
  const brands = last ? scoresOf(last).map((s) => ({ host: s.host, label: s.label, isClient: s.isClient })) : []
  const points = rounds.map((r) => {
    const share: Record<string, number> = {}
    const presence: Record<string, number> = {}
    for (const s of scoresOf(r)) {
      share[s.host] = s.sharePct
      presence[s.host] = s.presencePct
    }
    return { at: r.generatedAt, share, presence }
  })
  return { brands, points }
}
