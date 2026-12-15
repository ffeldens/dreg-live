/**
 * Reply-To opcional dos e-mails do funil AEO/GEO (RESEND_REPLY_TO): as respostas caem numa caixa existente sem
 * precisar de MX no dominio do remetente. Env ausente/vazia = objeto vazio (payload identico ao historico).
 */
export function replyToField(): { replyTo?: string } {
  const v = (process.env.RESEND_REPLY_TO || '').trim()
  return v ? { replyTo: v } : {}
}
