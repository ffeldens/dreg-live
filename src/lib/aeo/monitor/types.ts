import type { BrandId } from '../brand'
import type { JobStatus, ReportData } from '../premium/types'
import type { PlanInterval } from './config'

export type SubStatus = 'active' | 'past_due' | 'canceled'

export interface SubscriptionRow {
  id: string
  created_at: string
  updated_at: string
  stripe_subscription_id: string
  stripe_customer_id: string | null
  status: SubStatus
  name: string
  company: string
  email: string
  whatsapp: string | null
  site_url: string
  competitors: string[]
  pitch: string | null
  lgpd: boolean
  /** URL secreta da pagina de evolucao: /aeo-geo/m/<token> (48 hex, como o relatorio) */
  token: string
  plan_interval: PlanInterval
  price_cents: number
  next_run_at: string | null
  last_run_at: string | null
  last_job_id: string | null
  /** fim agendado (cancelar no fim do periodo); a assinatura segue ativa ate la */
  cancel_at: string | null
  canceled_at: string | null
  /** Marca da assinatura (migracao 0010). Ausente antes da migracao = 'salesclub'. */
  brand?: BrandId
}

export type NewSubscription = Omit<SubscriptionRow, 'id' | 'created_at' | 'updated_at'>

/** Recorte enxuto do relatorio de uma rodada (so o que a pagina de evolucao e o comparador usam). */
export type RoundReport = Pick<ReportData, 'generatedAt' | 'overall' | 'brands' | 'host' | 'company' | 'sentiment'>

export interface RoundRow {
  jobId: string
  reportToken: string
  createdAt: string
  finishedAt: string | null
  status: JobStatus
  report: RoundReport | null
}
