import 'server-only'
import { getSupabaseAdminClient } from '@/lib/supabase/admin'
import { renderReportPdf } from './pdf'
import type { JobRow } from './types'

/**
 * PDF gerado uma vez e servido do cache (tabela aeo_premium_pdfs, base64). O relatorio e imutavel depois de
 * 'done', entao nao ha invalidacao alem de retry/revogacao (deletePdf). Sem a tabela, gera a cada pedido.
 */
const memory = new Map<string, Buffer>()
const inflight = new Map<string, Promise<Buffer>>()
const useMemoryOnly = () => process.env.AEO_STORE === 'memory'

export async function getCachedPdf(jobId: string): Promise<Buffer | null> {
  if (memory.has(jobId)) return memory.get(jobId)!
  if (useMemoryOnly()) return null
  try {
    const { data, error } = await getSupabaseAdminClient().from('aeo_premium_pdfs').select('pdf_base64').eq('job_id', jobId).maybeSingle()
    if (error || !data) return null
    const buf = Buffer.from((data as { pdf_base64: string }).pdf_base64, 'base64')
    memory.set(jobId, buf)
    return buf
  } catch {
    return null
  }
}

async function savePdf(jobId: string, buf: Buffer): Promise<void> {
  memory.set(jobId, buf)
  if (useMemoryOnly()) return
  try {
    const { error } = await getSupabaseAdminClient().from('aeo_premium_pdfs').upsert({ job_id: jobId, pdf_base64: buf.toString('base64') })
    if (error) console.error('[aeo-premium] cache de PDF nao gravado (migracao 0007?):', error.message)
  } catch (err) {
    console.error('[aeo-premium] cache de PDF falhou:', err)
  }
}

export async function deletePdf(jobId: string): Promise<void> {
  memory.delete(jobId)
  if (useMemoryOnly()) return
  try {
    await getSupabaseAdminClient().from('aeo_premium_pdfs').delete().eq('job_id', jobId)
  } catch {
    /* sem tabela: nada a apagar */
  }
}

/** Cache -> gera (uma geracao simultanea por job) -> grava. */
export async function getOrCreatePdf(job: Pick<JobRow, 'id' | 'report'>): Promise<Buffer> {
  const hit = await getCachedPdf(job.id)
  if (hit) return hit
  let p = inflight.get(job.id)
  if (!p) {
    p = renderReportPdf(job.report!)
      .then(async (buf) => {
        await savePdf(job.id, buf)
        return buf
      })
      .finally(() => inflight.delete(job.id))
    inflight.set(job.id, p)
  }
  return p
}
