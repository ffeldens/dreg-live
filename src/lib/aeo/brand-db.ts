import { brandId, type BrandId } from './brand'

/**
 * Marca nas tabelas do funil (migracao 0010, coluna `brand`, padrao 'salesclub'). Um Supabase serve dois projetos
 * Vercel (dreg-live = salesclub, veja-ia = vejaia): cada um so processa registros da propria marca.
 * Registro sem a coluna/valor (antes da 0010) conta como 'salesclub'.
 */
export const DEFAULT_BRAND: BrandId = 'salesclub'

export const asBrand = (v: unknown): BrandId => (v === 'vejaia' ? 'vejaia' : DEFAULT_BRAND)

/** Marca da linha, tolerando linhas antigas sem o campo. */
export const rowBrand = (r: { brand?: unknown } | null | undefined): BrandId => asBrand(r?.brand)

/** true = o erro do Supabase e "coluna brand inexistente" (migracao 0010 ainda nao rodou): cai no comportamento antigo. */
export function isMissingBrandColumn(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false
  if (!/\bbrand\b/i.test(err.message ?? '')) return false
  return err.code === '42703' || err.code === 'PGRST204' || /does not exist|schema cache|could not find/i.test(err.message ?? '')
}

/** Marca desta instancia (deployment). */
export const instanceBrand = (): BrandId => brandId()

/** Filtro PostgREST: salesclub inclui linhas antigas (brand nulo); vejaia so as marcadas. */
export function brandFilter<Q extends { eq(c: string, v: string): Q; or(f: string): Q }>(q: Q, b: BrandId): Q {
  return b === DEFAULT_BRAND ? q.or('brand.is.null,brand.eq.salesclub') : q.eq('brand', b)
}
