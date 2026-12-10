import { AI_CRAWLERS, type CrawlerName, type SiteAnalysis, type Tri } from './analyze'

/**
 * Pesos simples e transparentes. Cada dimensao soma 100 pontos.
 * Check nao avaliavel (null) sai do calculo: o score e a soma dos pesos
 * aprovados sobre a soma dos pesos avaliados.
 */

export type Dimension = 'AEO' | 'GEO'

export interface CheckDef {
  id: string
  label: string
  /** Peso por dimensao (ausente = nao conta naquela dimensao). */
  weights: Partial<Record<Dimension, number>>
  /** Dica acionavel quando o check reprova (PT-BR, sem travessao). */
  tip: string
  evaluate: (s: SiteAnalysis) => Tri
}

const crawler = (s: SiteAnalysis, name: CrawlerName): Tri => {
  if (!s.robots.crawlers) return null
  return s.robots.crawlers[name] === 'allowed'
}
const home = <T,>(s: SiteAnalysis, fn: (h: NonNullable<SiteAnalysis['home']>) => T): T | null =>
  s.home ? fn(s.home) : null
const has = (s: SiteAnalysis, ...types: string[]): Tri =>
  home(s, (h) => h.jsonLdTypes.some((t) => types.includes(t)))

const crawlerCheck = (
  name: CrawlerName,
  weight: number,
  consequence: string,
): CheckDef => ({
  id: `crawler:${name}`,
  label: `Robots libera o ${name}`,
  weights: { GEO: weight },
  tip: `Seu robots.txt bloqueia o ${name}: ${consequence}. Remova a regra Disallow para esse robô.`,
  evaluate: (s) => crawler(s, name),
})

export const CHECKS: CheckDef[] = [
  // ---- AEO
  {
    id: 'title',
    label: 'Title com tamanho adequado (15 a 65 caracteres)',
    weights: { AEO: 10 },
    tip: 'Ajuste o title da home para 15 a 65 caracteres, com o nome da empresa e a promessa principal. É a primeira coisa que mecanismos de resposta leem.',
    evaluate: (s) => home(s, (h) => h.titleLength >= 15 && h.titleLength <= 65),
  },
  {
    id: 'meta',
    label: 'Meta description com tamanho adequado (70 a 170 caracteres)',
    weights: { AEO: 10 },
    tip: 'Escreva uma meta description de 70 a 170 caracteres que responda em uma frase o que a empresa faz e para quem.',
    evaluate: (s) => home(s, (h) => h.metaDescriptionLength >= 70 && h.metaDescriptionLength <= 170),
  },
  {
    id: 'canonical',
    label: 'Canonical definido',
    weights: { AEO: 5 },
    tip: 'Defina a tag canonical na home para evitar que versões duplicadas da página dividam sua autoridade.',
    evaluate: (s) => home(s, (h) => !!h.canonical),
  },
  {
    id: 'noindex',
    label: 'Home indexável (sem noindex)',
    weights: { AEO: 10, GEO: 6 },
    tip: 'Sua home está com noindex: buscadores e IAs são instruídos a ignorar o site. Remova a tag assim que possível.',
    evaluate: (s) => home(s, (h) => !h.noindex),
  },
  {
    id: 'h1',
    label: 'H1 presente na home',
    weights: { AEO: 5 },
    tip: 'Inclua um H1 claro na home dizendo o que a empresa faz. Ele ancora o tema da página para os mecanismos de resposta.',
    evaluate: (s) => home(s, (h) => h.h1Count >= 1),
  },
  {
    id: 'jsonld',
    label: 'Dados estruturados (JSON-LD) presentes',
    weights: { AEO: 15 },
    tip: 'Seu site não tem dados estruturados (JSON-LD). Sem eles, mecanismos de resposta precisam adivinhar quem você é e o que oferece.',
    evaluate: (s) => home(s, (h) => h.jsonLdTypes.length > 0),
  },
  {
    id: 'faq',
    label: 'Seção de FAQ ou schema FAQPage',
    weights: { AEO: 15 },
    tip: 'Crie uma seção de perguntas frequentes com marcação FAQPage: respostas curtas e diretas são o formato que mais vira citação em respostas de IA.',
    evaluate: (s) => home(s, (h) => h.hasFaqSection),
  },
  {
    id: 'content-schema',
    label: 'Schema de oferta ou conteúdo (Product, Service, Article, LocalBusiness)',
    weights: { AEO: 10 },
    tip: 'Marque seus serviços ou produtos com schema Service ou Product, para que as IAs entendam sua oferta sem interpretação.',
    evaluate: (s) =>
      has(s, 'Product', 'Service', 'Article', 'BlogPosting', 'LocalBusiness', 'Offer', 'ProfessionalService', 'Course', 'SoftwareApplication', 'HowTo'),
  },
  {
    id: 'sitemap',
    label: 'sitemap.xml disponível',
    weights: { AEO: 10 },
    tip: 'Publique um sitemap.xml e referencie no robots.txt: ele mostra a buscadores e IAs todas as páginas que merecem ser lidas.',
    evaluate: (s) => s.sitemap,
  },
  {
    id: 'https',
    label: 'HTTPS ativo (HTTP redireciona para HTTPS)',
    weights: { AEO: 5 },
    tip: 'Force HTTPS: o acesso por HTTP deve redirecionar para a versão segura do site.',
    evaluate: (s) => s.https,
  },
  {
    id: 'www',
    label: 'www e domínio raiz coerentes (redirecionamento)',
    weights: { AEO: 5 },
    tip: 'Faça o www redirecionar para o domínio raiz (ou o inverso), para não ter dois sites idênticos competindo entre si.',
    evaluate: (s) => s.wwwCoherent,
  },
  // ---- GEO
  crawlerCheck('GPTBot', 8, 'você está invisível para o ChatGPT'),
  crawlerCheck('ClaudeBot', 6, 'você está fora do treinamento e da leitura do Claude'),
  crawlerCheck('Claude-SearchBot', 6, 'o Claude não consegue buscar seu site para responder usuários'),
  crawlerCheck('PerplexityBot', 6, 'o Perplexity não indexa seu site'),
  crawlerCheck('Perplexity-User', 3, 'o Perplexity não abre suas páginas quando um usuário pede'),
  crawlerCheck('Google-Extended', 6, 'você fica fora do Gemini e das respostas generativas do Google'),
  crawlerCheck('CCBot', 3, 'você fica fora do Common Crawl, base de muitos modelos de IA'),
  crawlerCheck('Applebot-Extended', 3, 'você fica fora dos recursos de IA da Apple'),
  crawlerCheck('Bingbot', 4, 'você perde o Bing, que alimenta o Copilot e o ChatGPT com busca'),
  {
    id: 'llms',
    label: 'llms.txt publicado',
    weights: { GEO: 12 },
    tip: 'Publique um /llms.txt: um resumo em texto simples do seu negócio e das páginas-chave, escrito para IAs lerem.',
    evaluate: (s) => s.llmsTxt,
  },
  {
    id: 'llms-full',
    label: 'llms-full.txt publicado',
    weights: { GEO: 3 },
    tip: 'Considere um /llms-full.txt com o conteúdo completo das páginas principais em texto limpo.',
    evaluate: (s) => s.llmsFullTxt,
  },
  {
    id: 'organization',
    label: 'Entidade Organization no schema',
    weights: { GEO: 12 },
    tip: 'Declare sua empresa como Organization no JSON-LD (nome, logo, site, contato). É assim que as IAs reconhecem você como uma entidade.',
    evaluate: (s) => has(s, 'Organization', 'LocalBusiness', 'Corporation', 'ProfessionalService', 'Person'),
  },
  {
    id: 'sameas',
    label: 'sameAs apontando para perfis oficiais',
    weights: { GEO: 8 },
    tip: 'Adicione sameAs no schema da organização com LinkedIn, Instagram e outros perfis oficiais: isso conecta seu site às fontes que as IAs já confiam.',
    evaluate: (s) => home(s, (h) => h.hasSameAs),
  },
  {
    id: 'website',
    label: 'Schema WebSite presente',
    weights: { GEO: 4 },
    tip: 'Inclua o schema WebSite na home, com nome e URL oficiais do site.',
    evaluate: (s) => has(s, 'WebSite'),
  },
  {
    id: 'text',
    label: 'Texto acessível na home (300 palavras ou mais, sem depender de JavaScript)',
    weights: { GEO: 10 },
    tip: 'Sua home entrega pouco texto no HTML inicial. Robôs de IA geralmente não executam JavaScript: coloque o conteúdo principal em texto renderizado no servidor.',
    evaluate: (s) => home(s, (h) => h.wordCount >= 300),
  },
]

export interface CheckResult {
  id: string
  label: string
  /** true = passou, false = reprovou, null = nao foi possivel avaliar. */
  pass: Tri
  weights: Partial<Record<Dimension, number>>
  tip: string
}

export interface SiteScores {
  AEO: number | null
  GEO: number | null
}

export interface SiteReport {
  analysis: SiteAnalysis
  checks: CheckResult[]
  scores: SiteScores
}

export function scoreSite(analysis: SiteAnalysis): SiteReport {
  const checks: CheckResult[] = CHECKS.map((c) => ({
    id: c.id,
    label: c.label,
    pass: analysis.reachable || c.id.startsWith('crawler:') || c.id === 'sitemap' || c.id.startsWith('llms')
      ? c.evaluate(analysis)
      : null,
    weights: c.weights,
    tip: c.tip,
  }))
  const scoreOf = (dim: Dimension): number | null => {
    let got = 0
    let total = 0
    for (const c of checks) {
      const w = c.weights[dim]
      if (!w || c.pass === null) continue
      total += w
      if (c.pass) got += w
    }
    return total === 0 ? null : Math.round((got / total) * 100)
  }
  return { analysis, checks, scores: { AEO: scoreOf('AEO'), GEO: scoreOf('GEO') } }
}

export interface Opportunity {
  id: string
  tip: string
  impact: number
}

/** Top N oportunidades: checks reprovados do site do participante, ordenados
 * por peso somado nas duas dimensoes. */
export function topOpportunities(report: SiteReport, n = 5): Opportunity[] {
  return report.checks
    .filter((c) => c.pass === false)
    .map((c) => ({ id: c.id, tip: c.tip, impact: (c.weights.AEO ?? 0) + (c.weights.GEO ?? 0) }))
    .sort((a, b) => b.impact - a.impact)
    .slice(0, n)
}

/** Checks em que o concorrente passa e o site do participante nao. */
export function competitorAdvantages(mine: SiteReport, rival: SiteReport): CheckResult[] {
  return mine.checks.filter((c, i) => c.pass === false && rival.checks[i]!.pass === true)
}

export { AI_CRAWLERS }
