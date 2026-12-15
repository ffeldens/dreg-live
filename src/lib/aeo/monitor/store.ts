import 'server-only'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import type { BrandId } from '../brand'
import { asBrand, brandFilter, DEFAULT_BRAND, instanceBrand, isMissingBrandColumn, rowBrand } from '../brand-db'
import type { NewSubscription, SubscriptionRow } from './types'

/** Persistencia das assinaturas do Monitor: Supabase (producao) ou memoria (AEO_STORE=memory: teste local/vitest). */
export interface MonitorStore {
  /** Idempotente por stripe_subscription_id: so o primeiro insert cria (created=true). */
  upsertFromCheckout(input: NewSubscription): Promise<{ row: SubscriptionRow; created: boolean }>
  getById(id: string): Promise<SubscriptionRow | null>
  getByToken(token: string): Promise<SubscriptionRow | null>
  getByStripeId(stripeSubscriptionId: string): Promise<SubscriptionRow | null>
  update(id: string, patch: Partial<SubscriptionRow>): Promise<void>
  /** Assinatura ativa ou em atraso do mesmo e-mail + site (evita assinar duas vezes a mesma coisa). */
  findLive(email: string, siteUrl: string): Promise<SubscriptionRow | null>
  /** Ativas com next_run_at vencido DA MARCA informada (padrao: a desta instancia), as mais atrasadas primeiro. */
  listDue(nowIso: string, limit: number, brand?: BrandId): Promise<SubscriptionRow[]>
  /**
   * Trava otimista da re-medicao: so avanca next_run_at se ele ainda for o valor lido e a assinatura
   * continuar ativa. Retorna null se outra execucao ja pegou (nao duplica rodada).
   */
  claimDue(id: string, expectedNextRun: string, newNextRun: string, nowIso: string): Promise<SubscriptionRow | null>
  list(): Promise<SubscriptionRow[]>
}

const TABLE = 'aeo_monitor_subscriptions'

class SupabaseMonitorStore implements MonitorStore {
  private db = () => getSupabaseAdminClient()

  async upsertFromCheckout(input: NewSubscription) {
    const existing = await this.getByStripeId(input.stripe_subscription_id)
    if (existing) return { row: existing, created: false }
    const row = { ...input, brand: input.brand ?? instanceBrand() }
    let { data, error } = await this.db().from(TABLE).insert(row).select().single()
    if (isMissingBrandColumn(error)) {
      // Migracao 0010 ainda nao rodou: grava como antes (sem a coluna).
      const { brand: _drop, ...legacy } = row
      void _drop
      ;({ data, error } = await this.db().from(TABLE).insert(legacy).select().single())
    }
    if (error) {
      if (error.code === '23505') {
        const again = await this.getByStripeId(input.stripe_subscription_id)
        if (again) return { row: again, created: false }
      }
      throw new Error(`${TABLE} insert: ${error.message}`)
    }
    return { row: data as SubscriptionRow, created: true }
  }
  private async one(col: string, val: string) {
    const { data, error } = await this.db().from(TABLE).select('*').eq(col, val).maybeSingle()
    if (error) throw new Error(error.message)
    return (data as SubscriptionRow) ?? null
  }
  getById(id: string) { return this.one('id', id) }
  getByToken(token: string) { return this.one('token', token) }
  getByStripeId(id: string) { return this.one('stripe_subscription_id', id) }
  async update(id: string, patch: Partial<SubscriptionRow>) {
    const { error } = await this.db().from(TABLE).update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw new Error(`${TABLE} update: ${error.message}`)
  }
  async findLive(email: string, siteUrl: string) {
    const { data, error } = await this.db()
      .from(TABLE).select('*').eq('email', email.toLowerCase()).eq('site_url', siteUrl).in('status', ['active', 'past_due']).limit(1)
    if (error) throw new Error(error.message)
    return ((data ?? [])[0] as SubscriptionRow) ?? null
  }
  async listDue(nowIso: string, limit: number, brand: BrandId = instanceBrand()) {
    const q = () => this.db().from(TABLE).select('*').eq('status', 'active').lte('next_run_at', nowIso).order('next_run_at', { ascending: true }).limit(limit)
    let { data, error } = await brandFilter(q(), brand)
    if (isMissingBrandColumn(error)) {
      // Sem a coluna (0010 pendente) so existe a marca historica.
      if (brand !== DEFAULT_BRAND) return []
      ;({ data, error } = await q())
    }
    if (error) throw new Error(error.message)
    return (data ?? []) as SubscriptionRow[]
  }
  async claimDue(id: string, expectedNextRun: string, newNextRun: string, nowIso: string) {
    const { data, error } = await this.db()
      .from(TABLE)
      .update({ next_run_at: newNextRun, last_run_at: nowIso, updated_at: nowIso })
      .eq('id', id).eq('status', 'active').eq('next_run_at', expectedNextRun)
      .select().maybeSingle()
    if (error) throw new Error(error.message)
    return (data as SubscriptionRow) ?? null
  }
  async list() {
    const out: SubscriptionRow[] = []
    for (let from = 0; from < 10_000; from += 1000) {
      const { data, error } = await this.db().from(TABLE).select('*').order('created_at', { ascending: true }).range(from, from + 999)
      if (error) throw new Error(error.message)
      out.push(...((data ?? []) as SubscriptionRow[]).map((r) => ({ ...r, brand: rowBrand(r) })))
      if (!data || data.length < 1000) break
    }
    return out
  }
}

// ------------------------------------------------------------------ memoria

const g = globalThis as unknown as { __aeoMonitorMem?: Map<string, SubscriptionRow> }
const mem = () => (g.__aeoMonitorMem ??= new Map())

class MemoryMonitorStore implements MonitorStore {
  async upsertFromCheckout(input: NewSubscription) {
    for (const r of mem().values()) if (r.stripe_subscription_id === input.stripe_subscription_id) return { row: structuredClone(r), created: false }
    const now = new Date().toISOString()
    const row: SubscriptionRow = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...structuredClone(input), brand: input.brand ?? instanceBrand() }
    mem().set(row.id, row)
    return { row: structuredClone(row), created: true }
  }
  private find(pred: (r: SubscriptionRow) => boolean) {
    for (const r of mem().values()) if (pred(r)) return structuredClone(r)
    return null
  }
  async getById(id: string) { return this.find((r) => r.id === id) }
  async getByToken(t: string) { return this.find((r) => r.token === t) }
  async getByStripeId(id: string) { return this.find((r) => r.stripe_subscription_id === id) }
  async update(id: string, patch: Partial<SubscriptionRow>) {
    const r = mem().get(id)
    if (r) Object.assign(r, structuredClone(patch), { updated_at: new Date().toISOString() })
  }
  async findLive(email: string, siteUrl: string) {
    return this.find((r) => r.email === email.toLowerCase() && r.site_url === siteUrl && (r.status === 'active' || r.status === 'past_due'))
  }
  async listDue(nowIso: string, limit: number, brand: BrandId = instanceBrand()) {
    return [...mem().values()]
      .filter((r) => rowBrand(r) === asBrand(brand))
      .filter((r) => r.status === 'active' && r.next_run_at && r.next_run_at <= nowIso)
      .sort((a, b) => a.next_run_at!.localeCompare(b.next_run_at!))
      .slice(0, limit)
      .map((r) => structuredClone(r))
  }
  async claimDue(id: string, expected: string, next: string, nowIso: string) {
    const r = mem().get(id)
    if (!r || r.status !== 'active' || r.next_run_at !== expected) return null
    Object.assign(r, { next_run_at: next, last_run_at: nowIso, updated_at: nowIso })
    return structuredClone(r)
  }
  async list() {
    return [...mem().values()].map((r) => structuredClone(r))
  }
}

let store: MonitorStore | null = null
export function getMonitorStore(): MonitorStore {
  if (store) return store
  store = process.env.AEO_STORE === 'memory' ? new MemoryMonitorStore() : new SupabaseMonitorStore()
  return store
}
export function setMonitorStoreForTests(s: MonitorStore | null) {
  store = s
}
export function resetMonitorMemory() {
  g.__aeoMonitorMem = undefined
}
export { MemoryMonitorStore }
