import 'server-only'
import { randomBytes } from 'node:crypto'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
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
  nextRunnableId(): Promise<string | null>
  /** Registra evento do webhook. false = ja visto (duplicado). */
  recordEvent(id: string, ev: { type: string; jobId?: string | null; outcome?: string; payload?: unknown }): Promise<boolean>
  list(limit: number): Promise<JobRow[]>
  /** Jobs de preco 0 (codigo gratuito) ja criados para este e-mail. */
  countFreeByEmail(email: string): Promise<number>
}

export const newToken = () => randomBytes(24).toString('hex')

// ---------------------------------------------------------------- supabase

class SupabaseStore implements JobStore {
  private db = () => getSupabaseAdminClient()

  async create(input: NewJob): Promise<JobRow> {
    const { data, error } = await this.db().from('aeo_premium_jobs').insert(input).select().single()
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
  async nextRunnableId() {
    const { data, error } = await this.db()
      .from('aeo_premium_jobs')
      .select('id')
      .in('status', ['paid', 'processing'])
      .or(`locked_until.is.null,locked_until.lt.${new Date().toISOString()}`)
      .order('created_at', { ascending: true })
      .limit(1)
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
  async list(limit: number) {
    const { data, error } = await this.db()
      .from('aeo_premium_jobs')
      .select(
        'id,created_at,status,stage,name,company,email,site_url,competitor_urls,progress_done,progress_total,progress_label,attempts,error,tokens_in,tokens_out,cost_usd,cost_brl,usage_by_stage,email_sent_at,report_token,pricing:state->pricing',
      )
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw new Error(error.message)
    return (data ?? []) as unknown as JobRow[]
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
      ...input, paid_at: null, payment_ref: null, lead_posted_at: null, locked_until: null, attempts: 0,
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
  async nextRunnableId() {
    for (const r of mem().jobs.values()) {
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
