import type { BrandId } from '../brand'
import type { SiteReport } from '../scoring'

export type JobStatus = 'pending_payment' | 'paid' | 'processing' | 'done' | 'failed'
export type StageId = 'extract' | 'questions' | 'queries' | 'technical' | 'report' | 'deliver'
export type EngineId = 'chatgpt' | 'perplexity' | 'claude' | 'gemini'
export type BrandKey = 'client' | 'c1' | 'c2' | 'c3'
/** 'marca' = pergunta direta sobre uma marca (fora do share of voice: a marca esta na pergunta). */
export type QuestionStage = 'descoberta' | 'consideracao' | 'comparacao' | 'decisao' | 'marca'

export interface BrandInfo {
  key: BrandKey
  label: string
  host: string
  aliases: string[]
  /** nome comercial extraido do site, usado nas perguntas diretas quando difere do digitado no form */
  queryName?: string
}

export interface Profile {
  valueProp: string
  audience: string
  category: string
  brands: BrandInfo[]
}

export interface BuyerQuestion {
  id: number
  text: string
  stage: QuestionStage
  /** so stage 'marca': de qual marca e a pergunta */
  brand?: BrandKey
}

export interface Mention {
  mentioned: boolean
  cited: boolean
  /** ordem de citacao no texto entre as marcas do painel (1 = 1a marca citada). Ausente em jobs antigos e quando so houve citacao por link. */
  rank?: number
}

export interface AnswerRecord {
  q: number
  engine: EngineId
  text: string
  citations: string[]
  mentions: Record<string, Mention>
  error?: string
  /** tentativas desta consulta (retry individual: ate 3 antes de desistir) */
  tries?: number
}

export interface EngineMeta {
  id: EngineId
  label: string
  model: string
  /** true = respondeu com busca web ativa; false = "de memoria" (sem busca). */
  search: boolean
}

/** Tier dos motores: economic (padrao, modelos baratos) ou robust (modelos de topo, mais perto dos apps de consumo). */
export type EngineTier = 'economic' | 'robust'

/** Pergunta fixa fornecida no pedido (caminho interno/admin). `stage` opcional: padrao 'descoberta'. */
export interface FixedQuestion {
  text: string
  stage?: Exclude<QuestionStage, 'marca'>
}

export interface JobState {
  profile?: Profile
  questions?: BuyerQuestion[]
  engines?: EngineMeta[]
  answers: Record<string, AnswerRecord>
  technical?: Record<string, SiteReport>
  /** Preco cobrado e codigo promocional usado (medicao de conversao por canal). */
  pricing?: { code: string | null; cents: number; fullCents: number }
  /** Sentimento e temas por marca (1 chamada de LLM). Opcional: ausente em jobs antigos e quando a etapa falha. */
  sentiment?: BrandSentiment[]
  /** Tier dos motores deste job. Ausente = 'economic' (todo caminho existente). Guardado no state: sem migracao. */
  engineTier?: EngineTier
  /** Perguntas definidas pelo pedido (medicao recorrente): pulam a geracao por IA. Ausente = fluxo normal. */
  fixedQuestions?: FixedQuestion[]
}

export interface StageUsage {
  inTok: number
  outTok: number
  requests: number
  usd: number
}

export interface JobRow {
  id: string
  created_at: string
  updated_at: string
  status: JobStatus
  stage: StageId
  name: string
  company: string
  email: string
  whatsapp: string | null
  site_url: string
  competitor_urls: string[]
  pitch: string | null
  lgpd: boolean
  report_token: string
  paid_at: string | null
  payment_ref: Record<string, unknown> | null
  lead_posted_at: string | null
  locked_until: string | null
  attempts: number
  progress_done: number
  progress_total: number
  progress_label: string | null
  engines: string[]
  state: JobState
  report: ReportData | null
  error: string | null
  tokens_in: number
  tokens_out: number
  cost_usd: number
  cost_brl: number
  usage_by_stage: Record<string, StageUsage>
  email_sent_at: string | null
  email_id: string | null
  finished_at: string | null
  /** Marca que criou o job (migracao 0010). Ausente antes da migracao = 'salesclub'. */
  brand?: BrandId
}

export type NewJob = Pick<
  JobRow,
  'name' | 'company' | 'email' | 'whatsapp' | 'site_url' | 'competitor_urls' | 'pitch' | 'lgpd' | 'report_token'
> & { /** padrao: a marca da instancia */ brand?: BrandId }

// ------------------------------------------------------------- relatorio

export interface SovRow {
  key: BrandKey
  label: string
  host: string
  /** respostas que mencionam a marca / respostas validas */
  mentioned: number
  total: number
  presencePct: number
  /** menções da marca / menções totais das 4 marcas */
  sharePct: number
}

/** Em que ordem a marca aparece no texto das respostas em que e citada (so respostas de comprador). */
export interface PositionRow {
  key: BrandKey
  label: string
  host: string
  /** respostas em que a marca aparece no texto e a ordem foi medida */
  appearances: number
  /** posicao media (1 = primeira marca citada) */
  avgRank: number
  /** % das aparicoes por posicao: [1a, 2a, 3a, 4a...] */
  dist: number[]
}

export interface EngineSov {
  engine: EngineMeta
  valid: number
  failed: number
  rows: SovRow[]
}

export interface MatrixRow {
  q: number
  text: string
  stage: QuestionStage
  /** por marca: em quantos motores apareceu / motores com resposta valida */
  cells: Record<string, { hits: number; of: number }>
}

export interface Highlight {
  q: number
  question: string
  engine: string
  appeared: string[]
  excerpt: string
}

export interface ActionItem {
  title: string
  why: string
  how: string
  priority: 'alta' | 'media' | 'baixa'
}

export interface TechRow {
  key: BrandKey
  label: string
  host: string
  aeo: number | null
  geo: number | null
  reachable: boolean
}

export interface BrandViewEngine {
  engine: string
  /** false = a IA admitiu nao conhecer a marca ou deu resposta generica (achado em si) */
  knows: boolean
  summary: string
  excerpt: string
}

export interface BrandView {
  key: BrandKey
  label: string
  host: string
  engines: BrandViewEngine[]
}

export type Sentiment = 'positive' | 'neutral' | 'negative'

export interface SentimentTheme {
  label: string
  sentiment: Sentiment
  /** quantos trechos classificados sustentam o tema */
  mentions: number
}

/** Sentimento das passagens que citam a marca, classificado por IA nas respostas coletadas na rodada. */
export interface BrandSentiment {
  key: BrandKey
  label: string
  host: string
  /** trechos (respostas) que citam a marca no texto, antes da classificacao */
  found: number
  /** trechos efetivamente classificados */
  analyzed: number
  /** false = menos de 3 mencoes classificadas: sem percentuais nem temas */
  sufficient: boolean
  positivePct?: number
  neutralPct?: number
  negativePct?: number
  /** positivePct - negativePct */
  net?: number
  themes: SentimentTheme[]
}

export interface ReportData {
  generatedAt: string
  company: string
  host: string
  summary: string[]
  profile: { valueProp: string; audience: string; category: string }
  engines: EngineMeta[]
  totalAnswers: number
  failedAnswers: number
  overall: SovRow[]
  perEngine: EngineSov[]
  matrix: MatrixRow[]
  highlights: Highlight[]
  tech: TechRow[]
  /** checks reprovados do cliente e se cada concorrente passa */
  techChecks: { id: string; label: string; client: boolean | null; rivals: Record<string, boolean | null> }[]
  /** politica de treinamento de IA: informativa, fora da nota. blocked por marca. */
  training: { bot: string; blocked: Record<string, boolean | null> }[]
  techPlan: ActionItem[]
  contentPlan: ActionItem[]
  brands: { key: BrandKey; label: string; host: string }[]
  /** "O que as IAs dizem sobre as marcas" (perguntas diretas). Ausente em relatorios antigos. */
  brandView?: BrandView[]
  /** true so em jobs com perguntas fixas (definidas no pedido, nao geradas pela IA). Ausente nos demais. */
  questionsFixed?: boolean
  /** Ordem de citacao por marca. Ausente em relatorios antigos (jobs sem `rank` nas respostas). */
  position?: PositionRow[]
  /** Sentimento e temas por marca. Ausente em relatorios antigos ou quando a etapa falhou. */
  sentiment?: BrandSentiment[]
}
