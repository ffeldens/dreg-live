import 'server-only'
import { randomBytes } from 'node:crypto'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import type { BrandId } from '../brand'
import { asBrand, brandFilter, DEFAULT_BRAND, instanceBrand, isMissingBrandColumn, rowBrand } from '../brand-db'
import type { StatRow } from './dashboard'
import type { RoundRow } from '../monitor/types'
import type { JobRow, NewJob } from './types'

/**
 * Persistencia da fila. Implementacao Supabase (producao) e em memoria
 * (AEO_STORE=memory: teste local/vitest, sem tocar no banco).
 */
export interface JobStore {
  create(input: NewJob): Promise<JobRow>
  get(id: string): Promise<JobRow | null>
  getByToken(token: string): Promise<JobRow | null>
  update(id: string, patch: Partial<JobRow>): Promise<void>
  /** Atomico: pending_payment -> paid. Retorna null se o job nao estava pendente. */
  markPaid(id: string, paymentRef: Record<string, unknown>): Promise<JobRow | null>
  /** Atomico: pega o lock de execucao. Retorna null se ocupado/inexistente/nao executavel. */
  claim(id: string, lockMs: number): Promise<JobRow | null>
  /** Proximo job executavel DA MARCA informada (padrao: a desta instancia). Jobs antigos sem marca = 'salesclub'. */
  nextRunnableId(brand?: BrandId): Promise<string | null>
  /** Registra evento do webhook. false = ja visto (duplicado). */
  recordEvent(id: string, ev: { type: string; jobId?: string | null; outcome?: string; payload?: unknown }): Promise<boolean>
  list(limit: number): Promise<JobRow[]>
  /** Jobs de preco 0 (codigo gratuito) ja criados para este e-mail. */
  countFreeByEmail(email: string): Promise<number>
  /** Todos os jobs em linhas enxutas (sem state/report), para o painel admin. */
  statsRows(): Promise<StatRow[]>
  /** created_at dos leads free (aeo_leads) desde `sinceIso` + total historico. */
  leadStats(sinceIso: string, brand?: BrandId): Promise<{ dates: string[]; total: number }>
  /** Rodadas do Monitor de uma assinatura (jobs com payment_ref.subscription_id), da mais antiga a mais nova. */
  listRounds(subscriptionId: string): Promise<RoundRow[]>
}

export const newToken = () => randomBytes(24).toString('hex')

// ---------------------------------------------------------------- supabase

class SupabaseStore implements JobStore {
  private db = () => getSupabaseAdminClient()

  async create(input: NewJob): Promise<JobRow> {
    const row = { ...input, brand: input.brand ?? instanceBrand() }
    let { data, error } = await this.db().from('aeo_premium_jobs').insert(row).select().single()
    if (isMissingBrandColumn(error)) {
      // Migracao 0010 ainda nao rodou: grava como antes (sem a coluna).
      const { brand: _drop, ...legacy } = row
      void _drop
      ;({ data, error } = await this.db().from('aeo_premium_jobs').insert(legacy).select().single())
    }
    if (error) throw new Error(`aeo_premium_jobs insert: ${error.message}`)
    return data as JobRow
  }
  async get(id: string) {
    const { data, error } = await this.db().from('aeo_premium_jobs').select('*').eq('id', id).maybeSingle()
    if (error) throw new Error(error.message)
    return (data as JobRow) ?? null
  }
  async getByToken(token: string) {
    const { data, error } = await this.db().from('aeo_premium_jobs').select('*').eq('report_token', token).maybeSingle()
    if (error) throw new Error(error.message)
    return (data as JobRow) ?? null
  }
  async update(id: string, patch: Partial<JobRow>) {
    const { error } = await this.db()
      .from('aeo_premium_jobs')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) throw new Error(`aeo_premium_jobs update: ${error.message}`)
  }
  async markPaid(id: string, paymentRef: Record<string, unknown>) {
    const now = new Date().toISOString()
    const { data, error } = await this.db()
      .from('aeo_premium_jobs')
      .update({ status: 'paid', paid_at: now, payment_ref: paymentRef, updated_at: now })
      .eq('id', id)
      .eq('status', 'pending_payment')
      .select()
      .maybeSingle()
    if (error) throw new Error(error.message)
    return (data as JobRow) ?? null
  }
  async claim(id: string, lockMs: number) {
    const now = new Date()
    const { data, error } = await this.db()
      .from('aeo_premium_jobs')
      .update({ status: 'processing', locked_until: new Date(now.getTime() + lockMs).toISOString(), updated_at: now.toISOString() })
      .eq('id', id)
      .in('status', ['paid', 'processing'])
      .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
      .select()
      .maybeSingle()
    if (error) throw new Error(error.message)
    return (data as JobRow) ?? null
  }
  async nextRunnableId(brand: BrandId = instanceBrand()) {
    const q = () =>
      this.db()
        .from('aeo_premium_jobs')
        .select('id')
        .in('status', ['paid', 'processing'])
        .or(`locked_until.is.null,locked_until.lt.${new Date().toISOString()}`)
        .order('created_at', { ascending: true })
        .limit(1)
    let { data, error } = await brandFilter(q(), brand)
    if (isMissingBrandColumn(error)) {
      // Sem a coluna (0010 pendente) so existe a marca historica: o Sales Club processa como sempre; a Veja-IA nao pega nada.
      if (brand !== DEFAULT_BRAND) return null
      ;({ data, error } = await q())
    }
    if (error) throw new Error(error.message)
    return (data?.[0]?.id as string) ?? null
  }
  async recordEvent(id: string, ev: { type: string; jobId?: string | null; outcome?: string; payload?: unknown }) {
    const { error } = await this.db()
      .from('aeo_premium_events')
      .insert({ id, type: ev.type, job_id: ev.jobId ?? null, outcome: ev.outcome ?? null, payload: ev.payload ?? null })
    if (error) {
      if (error.code === '23505') return false
      throw new Error(error.message)
    }
    return true
  }
  async countFreeByEmail(email: string) {
    const { count, error } = await this.db()
      .from('aeo_premium_jobs')
      .select('id', { count: 'exact', head: true })
      .eq('email', email.toLowerCase())
      .eq('state->pricing->>cents', '0')
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  async statsRows() {
    const out: StatRow[] = []
    const cols = 'id,created_at,updated_at,status,stage,company,site_url,attempts,error,tokens_in,tokens_out,cost_usd,cost_brl,usage_by_stage,paid_at,finished_at,report_token,payment_ref,pricing:state->pricing,engineTier:state->>engineTier'
    let withBrand = true
    // PostgREST limita a resposta (1000 linhas): pagina ate acabar.
    for (let from = 0; from < 20_000; from += 1000) {
      let { data, error } = await this.db()
        .from('aeo_premium_jobs')
        .select((withBrand ? `${cols},brand` : cols) as '*')
        .order('created_at', { ascending: true })
        .range(from, from + 999)
      if (withBrand && isMissingBrandColumn(error)) {
        withBrand = false // 0010 pendente: todos os jobs sao 'salesclub'
        ;({ data, error } = await this.db().from('aeo_premium_jobs').select(cols as '*').order('created_at', { ascending: true }).range(from, from + 999))
      }
      if (error) throw new Error(error.message)
      out.push(...((data ?? []) as unknown as StatRow[]).map((r) => ({ ...r, brand: rowBrand(r) })))
      if (!data || data.length < 1000) break
    }
    return out
  }
  async leadStats(sinceIso: string, brand?: BrandId) {
    const db = this.db()
    const run = (filter: boolean) => {
      let a = db.from('aeo_leads').select('created_at').gte('created_at', sinceIso).order('created_at', { ascending: false }).limit(5000)
      let b = db.from('aeo_leads').select('id', { count: 'exact', head: true })
      if (filter && brand) {
        a = brandFilter(a, brand)
        b = brandFilter(b, brand)
      }
      return Promise.all([a, b])
    }
    let [recent, total] = await run(true)
    if (isMissingBrandColumn(recent.error) || isMissingBrandColumn(total.error)) {
      // 0010 pendente: leads sao todos 'salesclub'.
      if (brand && brand !== DEFAULT_BRAND) return { dates: [], total: 0 }
      ;[recent, total] = await run(false)
    }
    if (recent.error) throw new Error(recent.error.message)
    return { dates: (recent.data ?? []).map((r) => r.created_at as string), total: total.count ?? 0 }
  }
  async listRounds(subscriptionId: string) {
    const { data, error } = await this.db()
      .from('aeo_premium_jobs')
      .select(
        'id,created_at,finished_at,status,report_token,generatedAt:report->>generatedAt,overall:report->overall,brands:report->brands,host:report->>host,company:report->>company,sentiment:report->sentiment',
      )
      .eq('payment_ref->>subscription_id', subscriptionId)
      .order('created_at', { ascending: true })
      .limit(120)
    if (error) throw new Error(error.message)
    return ((data ?? []) as unknown as Array<Record<string, unknown>>).map((r) => ({
      jobId: r.id as string,
      reportToken: r.report_token as string,
      createdAt: r.created_at as string,
      finishedAt: (r.finished_at as string | null) ?? null,
      status: r.status as RoundRow['status'],
      report: r.overall
        ? ({ generatedAt: r.generatedAt, overall: r.overall, brands: r.brands ?? [], host: r.host, company: r.company, ...(r.sentiment ? { sentiment: r.sentiment } : {}) } as RoundRow['report'])
        : null,
    }))
  }
  async list(limit: number) {
    const cols = 'id,created_at,status,stage,name,company,email,site_url,competitor_urls,progress_done,progress_total,progress_label,attempts,error,tokens_in,tokens_out,cost_usd,cost_brl,usage_by_stage,email_sent_at,report_token,pricing:state->pricing'
    const q = (c: string) => this.db().from('aeo_premium_jobs').select(c as '*').order('created_at', { ascending: false }).limit(limit)
    let { data, error } = await q(`${cols},brand`)
    if (isMissingBrandColumn(error)) ({ data, error } = await q(cols))
    if (error) throw new Error(error.message)
    return ((data ?? []) as unknown as JobRow[]).map((r) => ({ ...r, brand: rowBrand(r) }))
  }
}

// ------------------------------------------------------------------ memoria

interface MemGlobal {
  jobs: Map<string, JobRow>
  events: Set<string>
}
const g = globalThis as unknown as { __aeoMem?: MemGlobal }
const mem = (): MemGlobal => (g.__aeoMem ??= { jobs: new Map(), events: new Set() })

class MemoryStore implements JobStore {
  async create(input: NewJob) {
    const now = new Date().toISOString()
    const row: JobRow = {
      id: crypto.randomUUID(), created_at: now, updated_at: now, status: 'pending_payment', stage: 'extract',
      ...input, brand: input.brand ?? instanceBrand(), paid_at: null, payment_ref: null, lead_posted_at: null, locked_until: null, attempts: 0,
      progress_done: 0, progress_total: 0, progress_label: null, engines: [], state: { answers: {} }, report: null,
      error: null, tokens_in: 0, tokens_out: 0, cost_usd: 0, cost_brl: 0, usage_by_stage: {},
      email_sent_at: null, email_id: null, finished_at: null,
    }
    mem().jobs.set(row.id, row)
    return structuredClone(row)
  }
  async get(id: string) {
    const r = mem().jobs.get(id)
    return r ? structuredClone(r) : null
  }
  async getByToken(token: string) {
    for (const r of mem().jobs.values()) if (r.report_token === token) return structuredClone(r)
    return null
  }
  async update(id: string, patch: Partial<JobRow>) {
    const r = mem().jobs.get(id)
    if (r) Object.assign(r, structuredClone(patch), { updated_at: new Date().toISOString() })
  }
  async markPaid(id: string, paymentRef: Record<string, unknown>) {
    const r = mem().jobs.get(id)
    if (!r || r.status !== 'pending_payment') return null
    Object.assign(r, { status: 'paid', paid_at: new Date().toISOString(), payment_ref: paymentRef })
    return structuredClone(r)
  }
  async claim(id: string, lockMs: number) {
    const r = mem().jobs.get(id)
    if (!r || !['paid', 'processing'].includes(r.status)) return null
    if (r.locked_until && new Date(r.locked_until).getTime() > Date.now()) return null
    Object.assign(r, { status: 'processing', locked_until: new Date(Date.now() + lockMs).toISOString() })
    return structuredClone(r)
  }
  async nextRunnableId(brand: BrandId = instanceBrand()) {
    for (const r of mem().jobs.values()) {
      if (rowBrand(r) !== asBrand(brand)) continue
      if (['paid', 'processing'].includes(r.status) && (!r.locked_until || new Date(r.locked_until).getTime() <= Date.now())) return r.id
    }
    return null
  }
  async recordEvent(id: string) {
    if (mem().events.has(id)) return false
    mem().events.add(id)
    return true
  }
  async countFreeByEmail(email: string) {
    return [...mem().jobs.values()].filter((r) => r.email === email.toLowerCase() && r.state.pricing?.cents === 0).length
  }
  async statsRows() {
    return [...mem().jobs.values()].map((r) => ({ ...structuredClone(r), brand: rowBrand(r), pricing: r.state.pricing ?? null, engineTier: r.state.engineTier ?? null }) as unknown as StatRow)
  }
  async leadStats() {
    return { dates: [], total: 0 }
  }
  async listRounds(subscriptionId: string) {
    return [...mem().jobs.values()]
      .filter((r) => (r.payment_ref as { subscription_id?: string } | null)?.subscription_id === subscriptionId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((r) => ({
        jobId: r.id, reportToken: r.report_token, createdAt: r.created_at, finishedAt: r.finished_at, status: r.status,
        report: r.report ? structuredClone({ generatedAt: r.report.generatedAt, overall: r.report.overall, brands: r.report.brands, host: r.report.host, company: r.report.company, ...(r.report.sentiment ? { sentiment: r.report.sentiment } : {}) }) : null,
      }))
  }
  async list(limit: number) {
    return [...mem().jobs.values()].slice(-limit).reverse().map((r) => structuredClone(r))
  }
}

let store: JobStore | null = null
export function getStore(): JobStore {
  if (store) return store
  store = process.env.AEO_STORE === 'memory' ? new MemoryStore() : new SupabaseStore()
  return store
}
export function setStoreForTests(s: JobStore | null) {
  store = s
}
export { MemoryStore }
