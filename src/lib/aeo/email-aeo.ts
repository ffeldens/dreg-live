import 'server-only'
import { Resend } from 'resend'
import { FULL_DIAGNOSIS_URL } from '../diagnosis-copy'
import {
  competitorAdvantages,
  topOpportunities,
  type SiteReport,
} from './scoring'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface AeoEmailInput {
  name: string
  company: string
  mine: SiteReport
  rival: SiteReport
}

export function buildAeoSubject(mine: SiteReport): string {
  return `Relatório preliminar de visibilidade AEO e GEO: ${mine.analysis.host}`
}

const fmt = (n: number | null) => (n === null ? 'n/d' : String(n))

function mark(pass: boolean | null): string {
  if (pass === true) return '<span style="color:#6AD1D2;font-weight:bold;">✓</span>'
  if (pass === false) return '<span style="color:#FA0100;font-weight:bold;">✗</span>'
  return '<span style="color:#54595F;font-size:11px;">não avaliado</span>'
}

function scoreBox(label: string, host: string, aeo: number | null, geo: number | null, accent: string): string {
  return `
    <td width="50%" valign="top" style="padding:0 6px;">
      <div style="background:#0C0C0C;border:1px solid #1F2124;border-radius:12px;padding:16px;text-align:center;">
        <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#54595F;">${label}</div>
        <div style="font-size:13px;color:#FAFAFA;margin:2px 0 12px;word-break:break-all;">${esc(host)}</div>
        <div style="font-size:11px;color:#54595F;">AEO</div>
        <div style="font-size:34px;font-weight:800;color:${accent};line-height:1.1;">${fmt(aeo)}</div>
        <div style="font-size:11px;color:#54595F;margin-top:8px;">GEO</div>
        <div style="font-size:34px;font-weight:800;color:${accent};line-height:1.1;">${fmt(geo)}</div>
      </div>
    </td>`
}

export function buildAeoHtml({ name, company, mine, rival }: AeoEmailInput): string {
  const rows = mine.checks
    .map((c, i) => {
      const r = rival.checks[i]!
      return `
      <tr>
        <td style="padding:8px 6px;border-bottom:1px solid #1F2124;font-size:13px;color:#FAFAFA;">${esc(c.label)}</td>
        <td align="center" style="padding:8px 6px;border-bottom:1px solid #1F2124;width:70px;">${mark(c.pass)}</td>
        <td align="center" style="padding:8px 6px;border-bottom:1px solid #1F2124;width:70px;">${mark(r.pass)}</td>
      </tr>`
    })
    .join('')

  const adv = competitorAdvantages(mine, rival)
  const advHtml = adv.length
    ? `<ul style="color:#FAFAFA;font-size:14px;line-height:1.6;padding-left:20px;margin:0 0 24px;">${adv
        .map((c) => `<li style="margin-bottom:4px;">${esc(c.label)}</li>`)
        .join('')}</ul>`
    : `<p style="color:#FAFAFA;font-size:14px;line-height:1.6;margin:0 0 24px;">Nos itens que conseguimos avaliar, o concorrente não está na sua frente em nenhum ponto. Continue assim.</p>`

  const opps = topOpportunities(mine, 5)
  const oppHtml = opps.length
    ? `<ol style="color:#FAFAFA;font-size:14px;line-height:1.6;padding-left:20px;margin:0 0 24px;">${opps
        .map((o) => `<li style="margin-bottom:8px;">${esc(o.tip)}</li>`)
        .join('')}</ol>`
    : `<p style="color:#FAFAFA;font-size:14px;line-height:1.6;margin:0 0 24px;">Nenhuma falha encontrada nos itens avaliados.</p>`

  const notEval = mine.analysis.reachable
    ? ''
    : `<p style="color:#FFB4B4;font-size:13px;margin:0 0 16px;">Não foi possível acessar a home de ${esc(mine.analysis.host)}: itens dependentes dela aparecem como não avaliados.</p>`
  const notEvalRival = rival.analysis.reachable
    ? ''
    : `<p style="color:#FFB4B4;font-size:13px;margin:0 0 16px;">Não foi possível acessar a home de ${esc(rival.analysis.host)}: itens dependentes dela aparecem como não avaliados.</p>`

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:#0C0C0C;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0C0C0C;padding:32px 0;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#121316;border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;max-width:100%;">
          <tr>
            <td style="background:#AF0002;padding:20px 28px;">
              <span style="color:#FAFAFA;font-size:13px;letter-spacing:1px;text-transform:uppercase;">Sales Club</span>
              <h1 style="color:#FFFFFF;font-size:20px;margin:6px 0 0;">Relatório preliminar de visibilidade AEO e GEO</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="color:#FAFAFA;font-size:15px;line-height:1.5;margin:0 0 4px;">Olá, ${esc(name)}!</p>
              <p style="color:#FAFAFA;font-size:15px;line-height:1.5;margin:0 0 20px;">Veja como o site da ${esc(company)} se compara ao do concorrente na leitura por mecanismos de resposta (AEO) e por IAs generativas (GEO). Notas de 0 a 100.</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;"><tr>
                ${scoreBox('Seu site', mine.analysis.host, mine.scores.AEO, mine.scores.GEO, '#FA0100')}
                ${scoreBox('Concorrente', rival.analysis.host, rival.scores.AEO, rival.scores.GEO, '#6AD1D2')}
              </tr></table>
              ${notEval}${notEvalRival}

              <h2 style="color:#FFFFFF;font-size:17px;margin:0 0 8px;">Onde o concorrente está na sua frente</h2>
              ${advHtml}

              <h2 style="color:#FFFFFF;font-size:17px;margin:0 0 8px;">Top oportunidades para o seu site</h2>
              ${oppHtml}

              <h2 style="color:#FFFFFF;font-size:17px;margin:0 0 8px;">Comparativo check a check</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td style="padding:6px;font-size:11px;color:#54595F;text-transform:uppercase;">Verificação</td>
                  <td align="center" style="padding:6px;font-size:11px;color:#54595F;text-transform:uppercase;">Você</td>
                  <td align="center" style="padding:6px;font-size:11px;color:#54595F;text-transform:uppercase;">Concorrente</td>
                </tr>
                ${rows}
              </table>

              <p style="color:#54595F;font-size:12px;line-height:1.5;margin:0 0 20px;">Avaliação preliminar e automatizada, baseada em leituras públicas da home, do robots.txt, do sitemap e do llms.txt. Ela não substitui uma auditoria completa e pode não captar regras aplicadas por firewall ou conteúdo carregado só por JavaScript. Pesos: AEO (title 10, meta 10, canonical 5, noindex 10, H1 5, JSON-LD 15, FAQ 15, schema de oferta 10, sitemap 10, HTTPS 5, www 5) e GEO (robôs de IA 45, llms.txt 15, Organization 12, sameAs 8, WebSite 4, texto acessível 10, noindex 6). Itens não avaliados ficam fora do cálculo.</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
                <td align="center">
                  <a href="${FULL_DIAGNOSIS_URL}" style="color:#FAFAFA;font-size:13px;text-decoration:underline;">Quer ir além? Conheça o diagnóstico comercial completo do Sales Club</a>
                </td>
              </tr></table>
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}

export function buildAeoText({ name, mine, rival }: AeoEmailInput): string {
  const adv = competitorAdvantages(mine, rival)
  const opps = topOpportunities(mine, 5)
  return [
    `Olá, ${name}!`,
    '',
    'Relatório preliminar de visibilidade AEO e GEO (notas de 0 a 100).',
    `Seu site (${mine.analysis.host}): AEO ${fmt(mine.scores.AEO)} | GEO ${fmt(mine.scores.GEO)}`,
    `Concorrente (${rival.analysis.host}): AEO ${fmt(rival.scores.AEO)} | GEO ${fmt(rival.scores.GEO)}`,
    '',
    'Onde o concorrente está na sua frente:',
    ...(adv.length ? adv.map((c) => `- ${c.label}`) : ['- Em nenhum item avaliado.']),
    '',
    'Top oportunidades:',
    ...(opps.length ? opps.map((o, i) => `${i + 1}. ${o.tip}`) : ['Nenhuma falha encontrada.']),
    '',
    'Avaliação preliminar e automatizada; não substitui uma auditoria completa.',
    `Diagnóstico comercial completo: ${FULL_DIAGNOSIS_URL}`,
  ].join('\n')
}

let client: Resend | null = null
function getClient(): Resend {
  if (client) return client
  const key = process.env.RESEND_API_KEY
  if (!key) throw new Error('RESEND_API_KEY nao configurada.')
  client = new Resend(key)
  return client
}

export const REPORT_CC = 'felipe@feldens.com'

export async function sendAeoEmail(
  to: string,
  input: AeoEmailInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const from = process.env.RESEND_FROM || 'Sales Club <diagnostico@mudacao.com.br>'
    const { data, error } = await getClient().emails.send({
      from,
      to,
      cc: to.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject: buildAeoSubject(input.mine),
      html: buildAeoHtml(input),
      text: buildAeoText(input),
    })
    if (error) {
      console.error('[aeo-geo] Resend retornou erro:', error)
      return { ok: false, error: error.message }
    }
    return { ok: true, id: data?.id }
  } catch (err) {
    console.error('[aeo-geo] Falha ao enviar e-mail:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'erro' }
  }
}
