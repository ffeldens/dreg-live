import type { SiteReport } from '../scoring'

export type JobStatus = 'pending_payment' | 'paid' | 'processing' | 'done' | 'failed'
export type StageId = 'extract' | 'questions' | 'queries' | 'technical' | 'report' | 'deliver'
export type EngineId = 'chatgpt' | 'perplexity' | 'claude' | 'gemini'
export type BrandKey = 'client' | 'c1' | 'c2' | 'c3'
export type QuestionStage = 'descoberta' | 'consideracao' | 'comparacao' | 'decisao'

export interface BrandInfo {
  key: BrandKey
  label: string
  host: string
  aliases: string[]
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
}

export interface Mention {
  mentioned: boolean
  cited: boolean
}

export interface AnswerRecord {
  q: number
  engine: EngineId
  text: string
  citations: string[]
  mentions: Record<string, Mention>
  error?: string
}

export interface EngineMeta {
  id: EngineId
  label: string
  model: string
  /** true = respondeu com busca web ativa; false = "de memoria" (sem busca). */
  search: boolean
}

export interface JobState {
  profile?: Profile
  questions?: BuyerQuestion[]
  engines?: EngineMeta[]
  answers: Record<string, AnswerRecord>
  technical?: Record<string, SiteReport>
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
}

export type NewJob = Pick<
  JobRow,
  'name' | 'company' | 'email' | 'whatsapp' | 'site_url' | 'competitor_urls' | 'pitch' | 'lgpd' | 'report_token'
>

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
}
