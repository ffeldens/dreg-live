'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getSupabaseBrowserClient } from './supabase/client'
import type { LiveResponseRow } from './live-aggregate'

const POLL_INTERVAL_MS = 5000

/**
 * Assina `responses` da sessao via Supabase Realtime (INSERT). Se o canal
 * cair, ativa fallback de polling a cada 5s ate reconectar (PRD secao 10 -
 * "Supabase Realtime cai").
 */
export function useLiveResponses(sessionId: string | null) {
  const [rows, setRows] = useState<LiveResponseRow[]>([])
  const [connected, setConnected] = useState(false)
  const rowsRef = useRef<LiveResponseRow[]>([])
  rowsRef.current = rows

  const fetchAll = useCallback(async () => {
    if (!sessionId) return
    const supabase = getSupabaseBrowserClient()
    const { data, error } = await supabase
      .from('responses')
      .select('id, answers, open_answer, score_overall, score_d, score_r, score_e, score_g, bottleneck, hidden, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    if (!error && data) {
      setRows(data as LiveResponseRow[])
    }
  }, [sessionId])

  useEffect(() => {
    if (!sessionId) return
    let pollTimer: ReturnType<typeof setInterval> | null = null
    let cancelled = false

    fetchAll()

    const supabase = getSupabaseBrowserClient()
    const channel = supabase
      .channel(`responses-${sessionId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'responses', filter: `session_id=eq.${sessionId}` },
        (payload) => {
          const row = payload.new as LiveResponseRow
          setRows((prev) => (prev.some((r) => r.id === row.id) ? prev : [...prev, row]))
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'responses', filter: `session_id=eq.${sessionId}` },
        (payload) => {
          const row = payload.new as LiveResponseRow
          setRows((prev) => prev.map((r) => (r.id === row.id ? row : r)))
        },
      )
      .subscribe((status) => {
        if (cancelled) return
        if (status === 'SUBSCRIBED') {
          setConnected(true)
          if (pollTimer) {
            clearInterval(pollTimer)
            pollTimer = null
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnected(false)
          if (!pollTimer) {
            pollTimer = setInterval(fetchAll, POLL_INTERVAL_MS)
          }
        }
      })

    return () => {
      cancelled = true
      if (pollTimer) clearInterval(pollTimer)
      supabase.removeChannel(channel)
    }
  }, [sessionId, fetchAll])

  return { rows, connected, refetch: fetchAll }
}
