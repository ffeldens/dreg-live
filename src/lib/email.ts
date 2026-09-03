import 'server-only'
import { Resend } from 'resend'
import { STAGE_NAMES, type Stage } from './questions'
import { formatScore, maturityLabel } from './scoring'
import { DIAGNOSIS_COPY, FULL_DIAGNOSIS_URL } from './diagnosis-copy'

export interface ResultEmailData {
  resultId: string
  scoreOverall: number
  scoreD: number
  scoreR: number
  scoreE: number
  scoreG: number
  bottleneck: Stage
}

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || 'https://diagnostico.mudacao.com.br'
}

function resultUrl(resultId: string): string {
  return `${siteUrl()}/resultado/${resultId}`
}

// Nome saiu do formulario (fluxo novo pede so whatsapp/email/LGPD no
// final) - assunto e saudacao passam a ser neutros, sem personalizacao.
export function buildEmailSubject(data: ResultEmailData): string {
  return `Seu diagnóstico DREG — nota ${formatScore(data.scoreOverall)}/10`
}

const BARS: Array<{ key: keyof ResultEmailData; stage: Stage }> = [
  { key: 'scoreD', stage: 'D' },
  { key: 'scoreR', stage: 'R' },
  { key: 'scoreE', stage: 'E' },
  { key: 'scoreG', stage: 'G' },
]

export function buildEmailHtml(data: ResultEmailData): string {
  const copy = DIAGNOSIS_COPY[data.bottleneck]
  const bars = BARS.map(({ key, stage }) => {
    const value = data[key] as number
    const pct = Math.max(4, (value / 10) * 100)
    const isBottleneck = stage === data.bottleneck
    return `
      <tr>
        <td style="padding:6px 0;font-family:Arial,sans-serif;font-size:14px;color:#FAFAFA;width:110px;">
          ${STAGE_NAMES[stage]}${isBottleneck ? ' ⚠️' : ''}
        </td>
        <td style="padding:6px 0;">
          <div style="background:#1F2124;border-radius:6px;overflow:hidden;height:14px;width:100%;">
            <div style="background:${isBottleneck ? '#FA0100' : '#AF0002'};height:14px;width:${pct}%;"></div>
          </div>
        </td>
        <td style="padding:6px 0 6px 10px;font-family:Arial,sans-serif;font-size:14px;color:#FAFAFA;width:50px;text-align:right;">
          ${formatScore(value)}
        </td>
      </tr>`
  }).join('')

  const recommendations = copy.recommendations
    .map((r) => `<li style="margin-bottom:6px;">${r}</li>`)
    .join('')

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#0C0C0C;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0C0C0C;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#121316;border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;">
            <tr>
              <td style="background:#AF0002;padding:20px 28px;">
                <span style="color:#FAFAFA;font-size:13px;letter-spacing:1px;text-transform:uppercase;">Sales Club</span>
                <h1 style="color:#FFFFFF;font-size:20px;margin:6px 0 0;">Diagnóstico Comercial DREG</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="color:#FAFAFA;font-size:15px;line-height:1.5;margin:0 0 4px;">Olá!</p>
                <p style="color:#FAFAFA;font-size:15px;line-height:1.5;margin:0 0 20px;">Aqui está o resultado do seu diagnóstico:</p>

                <div style="text-align:center;margin-bottom:24px;">
                  <div style="font-size:42px;font-weight:800;color:#FA0100;">${formatScore(data.scoreOverall)}<span style="font-size:20px;color:#54595F;">/10</span></div>
                  <div style="font-size:14px;color:#54595F;">${maturityLabel(data.scoreOverall)}</div>
                </div>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                  ${bars}
                </table>

                <h2 style="color:#FFFFFF;font-size:17px;margin:0 0 8px;">Gargalo: ${copy.title}</h2>
                <p style="color:#FAFAFA;font-size:14px;line-height:1.6;margin:0 0 12px;">${copy.paragraph}</p>
                <p style="color:#FAFAFA;font-size:14px;margin:0 0 6px;font-weight:bold;">Comece por:</p>
                <ol style="color:#FAFAFA;font-size:14px;line-height:1.6;padding-left:20px;margin:0 0 24px;">
                  ${recommendations}
                </ol>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" style="padding-bottom:12px;">
                      <a href="${FULL_DIAGNOSIS_URL}" style="display:inline-block;background:#AF0002;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 24px;border-radius:12px;">Fazer o diagnóstico completo (25 perguntas)</a>
                    </td>
                  </tr>
                  <tr>
                    <td align="center">
                      <a href="${resultUrl(data.resultId)}" style="color:#54595F;font-size:12px;">Ver este resultado online</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`
}

export function buildEmailText(data: ResultEmailData): string {
  const copy = DIAGNOSIS_COPY[data.bottleneck]
  const lines = [
    'Ola!',
    '',
    `Sua nota geral no Diagnostico Comercial DREG: ${formatScore(data.scoreOverall)}/10 (${maturityLabel(data.scoreOverall)})`,
    '',
    'Notas por etapa:',
    `- Desenhar: ${formatScore(data.scoreD)}`,
    `- Recrutar: ${formatScore(data.scoreR)}`,
    `- Educar: ${formatScore(data.scoreE)}`,
    `- Gerenciar: ${formatScore(data.scoreG)}`,
    '',
    `Gargalo: ${copy.title}`,
    copy.paragraph,
    '',
    'Comece por:',
    ...copy.recommendations.map((r, i) => `${i + 1}. ${r}`),
    '',
    `Faca o diagnostico completo (25 perguntas): ${FULL_DIAGNOSIS_URL}`,
    `Ver este resultado online: ${resultUrl(data.resultId)}`,
  ]
  return lines.join('\n')
}

let resendClient: Resend | null = null

function getResendClient(): Resend {
  if (resendClient) return resendClient
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('RESEND_API_KEY nao configurada.')
  resendClient = new Resend(apiKey)
  return resendClient
}

export async function sendResultEmail(to: string, data: ResultEmailData): Promise<boolean> {
  try {
    const from = process.env.RESEND_FROM || 'Sales Club <diagnostico@mudacao.com.br>'
    const resend = getResendClient()
    const { error } = await resend.emails.send({
      from,
      to,
      subject: buildEmailSubject(data),
      html: buildEmailHtml(data),
      text: buildEmailText(data),
    })
    if (error) {
      console.error('[email] Resend retornou erro:', error)
      return false
    }
    return true
  } catch (err) {
    console.error('[email] Falha ao enviar e-mail:', err)
    return false
  }
}
