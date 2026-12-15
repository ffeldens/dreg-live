import { excerptAround } from './brands'
import { topOpportunities, trainingPolicy, type SiteReport } from '../scoring'
import type {
  ActionItem, AnswerRecord, BrandInfo, BrandView, BrandKey, BuyerQuestion, EngineMeta, EngineSov, Highlight,
  BrandSentiment, MatrixRow, PositionRow, Profile, ReportData, SovRow, TechRow,
} from './types'

export interface BuildInput {
  company: string
  profile: Profile
  questions: BuyerQuestion[]
  engines: EngineMeta[]
  answers: Record<string, AnswerRecord>
  technical: Record<string, SiteReport>
  contentPlan: ActionItem[]
  /** resumo por `${marca}:${motor}` (LLM); sem ele a secao usa so os trechos */
  brandSummaries?: Record<string, string>
  /** sentimento e temas por marca (etapa opcional) */
  sentiment?: BrandSentiment[]
  generatedAt?: string
  /** perguntas definidas no pedido (nao geradas pela IA): registrado no relatorio */
  questionsFixed?: boolean
}

// A IA admitindo que nao conhece a marca (ou resposta generica) e um achado.
const UNKNOWN_RE = /n[aã]o (tenho|possuo|encontr|conhe[cç]|consegui|h[aá] (informa|dados|registro)|dispon)|sem informa[cç][oõ]es|n[aã]o foi poss[ií]vel (encontrar|localizar|verificar)|n[aã]o (est[aá] claro|sei)|falta de informa/i

/** Resposta de motor que sera exibida (trecho) para uma marca; a sintese por LLM parte da MESMA resposta. */
export function pickBrandAnswer<T extends { text: string }>(recs: T[]): T | undefined {
  return recs.find((r) => !UNKNOWN_RE.test(r.text)) ?? recs[0]
}

export const BRAND_EXCERPT_MAX = 320

export function brandExcerpt(text: string): string {
  const best = text.replace(/\s+/g, ' ').trim()
  return best.length > BRAND_EXCERPT_MAX ? best.slice(0, BRAND_EXCERPT_MAX).replace(/\s+\S*$/, '') + '...' : best
}

export const answerKey = (q: number, engine: string) => `${engine}:${q}`

function sovRows(brands: BrandInfo[], recs: AnswerRecord[]): SovRow[] {
  const valid = recs.length
  const counts = Object.fromEntries(brands.map((b) => [b.key, recs.filter((r) => r.mentions[b.key]?.mentioned).length]))
  const totalMentions = Object.values(counts).reduce((a, b) => a + b, 0)
  return brands.map((b) => ({
    key: b.key,
    label: b.label,
    host: b.host,
    mentioned: counts[b.key]!,
    total: valid,
    presencePct: valid ? Math.round((counts[b.key]! / valid) * 100) : 0,
    sharePct: totalMentions ? Math.round((counts[b.key]! / totalMentions) * 100) : 0,
  }))
}

/**
 * Ordem de citacao por marca: so conta respostas em que a marca aparece no texto com `rank` medido.
 * Retorna undefined quando nenhuma resposta tem rank (job antigo ou ninguem citado no texto): a secao some.
 */
export function positionRows(brands: BrandInfo[], recs: AnswerRecord[]): PositionRow[] | undefined {
  const rows: PositionRow[] = []
  for (const b of brands) {
    const ranks = recs.map((r) => r.mentions[b.key]?.rank).filter((x): x is number => typeof x === 'number' && x >= 1)
    if (!ranks.length) continue
    const dist = Array.from({ length: brands.length }, (_, i) => Math.round((ranks.filter((x) => x === i + 1).length / ranks.length) * 100))
    rows.push({
      key: b.key, label: b.label, host: b.host, appearances: ranks.length, dist,
      avgRank: Math.round((ranks.reduce((a, c) => a + c, 0) / ranks.length) * 10) / 10,
    })
  }
  return rows.length ? rows : undefined
}

export function fallbackContentPlan(gapQuestions: string[]): ActionItem[] {
  const items: ActionItem[] = gapQuestions.slice(0, 5).map((q) => ({
    title: `Publicar uma resposta direta para: "${q}"`,
    why: 'Nesta pergunta de comprador a IA cita concorrentes e não cita você.',
    how: 'Crie uma página ou artigo que responda a pergunta nas primeiras linhas, com dados, exemplos e FAQ marcado em schema FAQPage.',
    priority: 'alta',
  }))
  items.push({
    title: 'Criar um guia de comparação de fornecedores da sua categoria',
    why: 'Perguntas de comparação são as que mais levam a IA a listar nomes de empresas.',
    how: 'Publique um guia neutro com critérios de escolha, tabela comparativa e onde sua empresa se encaixa.',
    priority: 'media',
  })
  return items
}

export function buildReport(input: BuildInput): ReportData {
  const { company, profile, engines, technical } = input
  const questions = input.questions.filter((q) => q.stage !== 'marca')
  const brandQs = input.questions.filter((q) => q.stage === 'marca')
  const buyerIds = new Set(questions.map((q) => q.id))
  const brands = profile.brands
  const client = brands.find((b) => b.key === 'client')!
  const rivals = brands.filter((b) => b.key !== 'client')
  const all = Object.values(input.answers).filter((a) => buyerIds.has(a.q))
  const valid = all.filter((a) => !a.error)
  const failed = all.length - valid.length

  const overall = sovRows(brands, valid)
  const position = positionRows(brands, valid)
  const perEngine: EngineSov[] = engines.map((e) => {
    const recs = all.filter((a) => a.engine === e.id)
    const ok = recs.filter((a) => !a.error)
    return { engine: e, valid: ok.length, failed: recs.length - ok.length, rows: sovRows(brands, ok) }
  })

  const matrix: MatrixRow[] = questions.map((q) => {
    const recs = valid.filter((a) => a.q === q.id)
    return {
      q: q.id,
      text: q.text,
      stage: q.stage,
      cells: Object.fromEntries(
        brands.map((b) => [b.key, { hits: recs.filter((r) => r.mentions[b.key]?.mentioned).length, of: recs.length }]),
      ),
    }
  })

  // destaques: concorrente aparece, cliente nao
  const gaps = matrix
    .filter((m) => m.cells.client!.of > 0 && m.cells.client!.hits === 0 && rivals.some((r) => m.cells[r.key]!.hits > 0))
    .map((m) => ({ m, score: rivals.reduce((s, r) => s + m.cells[r.key]!.hits, 0) }))
    .sort((a, b) => b.score - a.score)
  const highlights: Highlight[] = gaps.slice(0, 6).map(({ m }) => {
    const recs = valid.filter((a) => a.q === m.q && !a.mentions.client?.mentioned)
    const best = recs
      .map((r) => ({ r, n: rivals.filter((x) => r.mentions[x.key]?.mentioned).length }))
      .sort((a, b) => b.n - a.n)[0]!
    const appeared = rivals.filter((x) => best.r.mentions[x.key]?.mentioned)
    return {
      q: m.q,
      question: m.text,
      engine: engines.find((e) => e.id === best.r.engine)?.label ?? best.r.engine,
      appeared: appeared.map((x) => x.label),
      excerpt: excerptAround(best.r.text, appeared[0]!),
    }
  })

  const rep = (k: BrandKey) => technical[k]
  const tech: TechRow[] = brands.map((b) => ({
    key: b.key, label: b.label, host: b.host,
    aeo: rep(b.key)?.scores.AEO ?? null, geo: rep(b.key)?.scores.GEO ?? null,
    reachable: rep(b.key)?.analysis.reachable ?? false,
  }))
  const clientTech = rep('client')
  const techChecks = (clientTech?.checks ?? []).map((c, i) => ({
    id: c.id,
    label: c.label,
    client: c.pass,
    rivals: Object.fromEntries(rivals.map((r) => [r.key, rep(r.key)?.checks[i]?.pass ?? null])),
  }))

  const training = clientTech
    ? trainingPolicy(clientTech.analysis).map((t, i) => ({
        bot: t.bot,
        blocked: Object.fromEntries(brands.map((b) => [b.key, technical[b.key] ? trainingPolicy(technical[b.key]!.analysis)[i]!.blocked : null])),
      }))
    : []

  const techPlan: ActionItem[] = clientTech
    ? topOpportunities(clientTech, 10).map((o) => {
        const c = clientTech.checks.find((x) => x.id === o.id)!
        const ahead = rivals.filter((r) => rep(r.key)?.checks.find((x) => x.id === o.id)?.pass === true).map((r) => r.label)
        return {
          title: c.label,
          why: ahead.length ? `Já resolvido por: ${ahead.join(', ')}.` : 'Falha encontrada no seu site.',
          how: o.tip,
          priority: o.impact >= 10 ? 'alta' : o.impact >= 5 ? 'media' : 'baixa',
        }
      })
    : []

  const contentPlan = input.contentPlan.length ? input.contentPlan : fallbackContentPlan(gaps.map((g) => g.m.text))

  // ------------------------------------------------------------ resumo
  const summary: string[] = []
  const me = overall.find((r) => r.key === 'client')!
  if (!valid.length) {
    summary.push('Não foi possível obter respostas válidas dos motores de IA nesta rodada. Entre em contato para refazermos a análise sem custo.')
  } else {
    const ranked = [...overall].sort((a, b) => b.mentioned - a.mentioned)
    const pos = ranked.findIndex((r) => r.key === 'client') + 1
    const leader = ranked[0]!
    const intro = `Em ${valid.length} respostas reais de IA (${questions.length} perguntas de comprador em ${engines.map((e) => e.label).join(', ')}), `
    if (leader.mentioned === 0) {
      // empate em zero nao e lideranca: ninguem foi citado
      summary.push(`${intro}nenhuma das ${brands.length} marcas comparadas foi citada, incluindo a ${company}.`)
    } else if (me.mentioned === 0) {
      summary.push(`${intro}a ${company} não foi citada em nenhuma delas, enquanto ${leader.label} aparece em ${leader.presencePct}%.`)
      summary.push(`${leader.label} é a marca mais citada (${leader.presencePct}% das respostas, ${leader.sharePct}% do share of voice). A ${company} tem ${me.sharePct}%.`)
    } else {
      summary.push(`${intro}a ${company} foi citada em ${me.presencePct}% delas e ocupa a ${pos}ª posição entre as ${brands.length} marcas comparadas.`)
      summary.push(
        leader.key === 'client'
          ? `A ${company} lidera a presença nas respostas, com ${me.sharePct}% do share of voice.`
          : `${leader.label} é a marca mais citada (${leader.presencePct}% das respostas, ${leader.sharePct}% do share of voice). A ${company} tem ${me.sharePct}%.`,
      )
    }
    const engRows = perEngine
      .filter((e) => e.valid > 0)
      .map((e) => ({ label: e.engine.label, pct: e.rows.find((r) => r.key === 'client')!.presencePct }))
      .sort((a, b) => b.pct - a.pct)
    if (engRows.length >= 2 && engRows.every((e) => e.pct === 0)) {
      summary.push(`A ${company} não apareceu em nenhum dos motores testados (${engRows.map((e) => e.label).join(', ')}).`)
    } else if (engRows.length >= 2 && engRows.every((e) => e.pct === engRows[0]!.pct)) {
      summary.push(`A presença da ${company} é a mesma em todos os motores testados (${engRows[0]!.pct}%).`)
    } else if (engRows.length >= 2) {
      summary.push(`Onde você mais aparece: ${engRows[0]!.label} (${engRows[0]!.pct}%). Onde menos aparece: ${engRows[engRows.length - 1]!.label} (${engRows[engRows.length - 1]!.pct}%).`)
    }
    const answered = matrix.filter((m) => m.cells.client!.of > 0).length
    summary.push(`Em ${gaps.length} de ${answered} perguntas, pelo menos um concorrente é citado e a ${company} não aparece. Cada uma delas é uma oportunidade de venda que a IA entrega ao concorrente.`)
  }
  const mt = tech.find((t) => t.key === 'client')
  const avgOf = (t: TechRow) => {
    const v = [t.aeo, t.geo].filter((x): x is number => x !== null)
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
  }
  const mine = mt ? avgOf(mt) : null
  const rivalAvgs = tech.filter((t) => t.key !== 'client').map(avgOf).filter((x): x is number => x !== null)
  if (mine !== null && rivalAvgs.length) {
    summary.push(
      `Na avaliação técnica do site (prontidão para as IAs, 0 a 100), a ${company} marca ${Math.round(mine)} contra média de ${Math.round(rivalAvgs.reduce((a, b) => a + b, 0) / rivalAvgs.length)} dos concorrentes. Essa nota mede a preparação do site; o placar acima mede o resultado real nas respostas.`,
    )
  }
  const first = contentPlan[0] ?? techPlan[0]
  if (first) summary.push(`Ação número 1: ${first.title.replace(/^./, (c) => c.toLowerCase())}.`)

  // ------------------------------------------- o que as IAs dizem sobre as marcas
  const brandView: BrandView[] = []
  for (const b of brands) {
    const ids = new Set(brandQs.filter((q) => q.brand === b.key).map((q) => q.id))
    const engs = engines.flatMap((e) => {
      const recs = Object.values(input.answers).filter((a) => ids.has(a.q) && a.engine === e.id && !a.error)
      if (!recs.length) return []
      const knows = !recs.every((r) => UNKNOWN_RE.test(r.text))
      const excerpt = brandExcerpt(pickBrandAnswer(recs)!.text)
      const summary = input.brandSummaries?.[`${b.key}:${e.id}`] ?? ''
      return [{ engine: e.label, knows, summary, excerpt }]
    })
    if (engs.length) brandView.push({ key: b.key, label: b.label, host: b.host, engines: engs })
  }

  return {
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    company,
    host: client.host,
    summary,
    profile: { valueProp: profile.valueProp, audience: profile.audience, category: profile.category },
    ...(input.questionsFixed ? { questionsFixed: true } : {}),
    engines,
    totalAnswers: all.length,
    failedAnswers: failed,
    overall,
    perEngine,
    matrix,
    highlights,
    tech,
    techChecks,
    training,
    techPlan,
    contentPlan,
    brands: brands.map((b) => ({ key: b.key, label: b.label, host: b.host })),
    brandView,
    ...(position ? { position } : {}),
    ...(input.sentiment?.length ? { sentiment: input.sentiment } : {}),
  }
}
