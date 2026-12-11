'use client'

import { useEffect } from 'react'
import { captureUtm } from '@/lib/aeo/utm-client'

/** Sem UI: guarda os utm_* da URL na sessao para o form (e as paginas seguintes) usarem. */
export function UtmCapture() {
  useEffect(() => { captureUtm() }, [])
  return null
}
