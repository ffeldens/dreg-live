import type { SupabaseClient } from '@supabase/supabase-js'

export interface DregSession {
  id: string
  slug: string
  title: string
  is_open: boolean
  is_active: boolean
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
