import type { SupabaseClient } from '@supabase/supabase-js'

export interface DregSession {
  id: string
  slug: string
  title: string
  is_open: boolean
  is_active: boolean
  // Metadados p/ comparativo entre sessoes e benchmark acumulado (ver
  // supabase/migrations/0002_session_metadata.sql, /comparar, /benchmark).
  audience_type: string | null
  city: string | null
  event_date: string | null // 'YYYY-MM-DD'
  client_name: string | null
  in_benchmark: boolean
  created_at: string
}

/** Busca a sessao atualmente marcada como ativa (selecionada no /admin). */
export async function getActiveSession(client: SupabaseClient): Promise<DregSession | null> {
  const { data, error } = await client
    .from('sessions')
    .select('*')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle()

  if (error) throw error
  return data as DregSession | null
}
