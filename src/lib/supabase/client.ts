'use client'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Cliente Supabase para o browser (chave anon). So le/escreve o que a
 * policy RLS permitir - ver supabase/schema.sql.
 *
 * Leitura lazy das envs: se faltar env em build time (sem Supabase
 * configurado ainda), o modulo nao quebra a compilacao - so falha em
 * runtime quando de fato usado sem configuracao.
 */
let browserClient: SupabaseClient | null = null

export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error(
      'Supabase nao configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    )
  }

  browserClient = createClient(url, anonKey, {
    realtime: { params: { eventsPerSecond: 10 } },
  })
  return browserClient
}
