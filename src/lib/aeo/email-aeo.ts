import { replyToField } from './reply-to'
import 'server-only'
import { Resend } from 'resend'
import { getBrand, logoImgHtml, pal } from './brand'
import { premiumEnabled, siteBase } from './premium/config'
import {
  competitorAdvantages,
  topOpportunities,
  trainingPolicy,
  type SiteReport,
} from './scoring'
import { teaserCopy, type TeaserResult } from './teaser'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export interface AeoEmailInput {
  name: string
  company: string
  mine: SiteReport
  rival: SiteReport
  /** mini-sonda de presenca em IAs; ausente quando desligada, sem key, estourou o tempo ou falhou */
  teaser?: TeaserResult | null
}

// ------------------------------------------------ resumo para o decisor

type Area = 'access' | 'summary' | 'identity' | 'faq' | 'text' | 'basics'

function areaOf(id: string): Area {
  if (id.startsWith('crawler:') || id === 'noindex') return 'access'
  if (id.startsWith('llms')) return 'summary'
  if (['jsonld', 'organization', 'sameas', 'website', 'content-schema'].includes(id)) return 'identity'
  if (id === 'faq') return 'faq'
  if (id === 'text') return 'text'
  return 'basics'
}

const AREA_RACE: Record<Area, string> = {
  access: 'no acesso dos robôs de busca das IAs ao site',
  summary: 'no resumo do negócio entregue às IAs',
  identity: 'na forma como a empresa é apresentada às IAs',
  faq: 'nas respostas às dúvidas dos clientes',
  text: 'no conteúdo que as IAs conseguem ler',
  basics: 'na vitrine básica do site',
}

const AREA_ACTION: Record<Area, string> = {
  access: 'liberar o acesso dos robôs de busca das IAs (ChatGPT, Claude, Perplexity e Google) ao seu site, hoje parte deles é barrada na porta',
  summary: 'entregar às IAs um resumo claro do que sua empresa faz e vende',
  identity: 'dizer às IAs, de forma organizada, quem é sua empresa e o que ela oferece',
  faq: 'responder no site as perguntas que o cliente faz antes de comprar',
  text: 'colocar o conteúdo principal do site em formato que as IAs consigam ler',
  basics: 'arrumar a vitrine básica do site (título, descrição e endereço) para ser bem lido',
}

const avg = (r: SiteReport): number | null => {
  const { AEO, GEO } = r.scores
  if (AEO === null && GEO === null) return null
  const v = [AEO, GEO].filter((x): x is number => x !== null)
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length)
}

export function buildExecutiveSummary(company: string, mine: SiteReport, rival: SiteReport): string[] {
  const m = avg(mine)
  const r = avg(rival)
  const out: string[] = []

  // 1. Onde a empresa esta hoje
  out.push(
    m === null
      ? `Não conseguimos acessar o site da ${company} para avaliar sua prontidão técnica para as IAs.`
      : `Na avaliação técnica preliminar, a ${company} marca ${m} de 100 em prontidão do site para ser encontrado e citado por IAs como ChatGPT, Gemini e Perplexity. A nota mede a preparação técnica do site, não a posição real da empresa nas respostas das IAs.`,
  )

  // 2. Comparacao em linguagem de corrida
  if (m !== null && r !== null) {
    const weight = new Map<Area, number>()
    for (const c of competitorAdvantages(mine, rival)) {
      const w = (c.weights.AEO ?? 0) + (c.weights.GEO ?? 0)
      weight.set(areaOf(c.id), (weight.get(areaOf(c.id)) ?? 0) + w)
    }
    const areas = [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a]) => AREA_RACE[a])
    if (m > r) {
      out.push(`Na avaliação técnica, você está na frente do concorrente: ${m} contra ${r}.`)
    } else if (areas.length) {
      out.push(`O concorrente marca ${r} e aparece na sua frente ${areas.join(' e ')}.`)
    } else {
      out.push(`Na avaliação técnica, vocês estão lado a lado: ${m} contra ${r} do concorrente.`)
    }
  }

  // 3. O que esta em jogo
  out.push(
    'Cada vez mais compradores perguntam direto a uma IA quem resolve o problema deles, e não só pesquisam no Google: quem não aparece na resposta nem entra na lista de candidatos.',
  )

  // 4. Acao numero 1
  const top = topOpportunities(mine, 1)[0]
  out.push(
    top
      ? `A ação número 1: ${AREA_ACTION[areaOf(top.id)]}.`
      : 'A ação número 1: manter o que já funciona e acompanhar de perto os movimentos do concorrente.',
  )
  return out
}

const premiumUrl = () => `${siteBase()}/aeo-geo/premium`

export function buildAeoSubject(mine: SiteReport): string {
  return `Avaliação técnica preliminar de AEO e GEO: ${mine.analysis.host}`
}

/** Bloco discreto "solucao X + Y" no fim do e-mail (vazio no Sales Club). */
function partnershipHtml(): string {
  const t = getBrand().partnership
  return t ? `\n              <p style="color:${pal.mute};font-size:11px;line-height:1.5;text-align:center;margin:16px 0 0;">${esc(t)}</p>` : ''
}

const fmt = (n: number | null) => (n === null ? 'n/d' : String(n))

function mark(pass: boolean | null): string {
  if (pass === true) return `<span style="color:${pal.teal};font-weight:bold;">✓</span>`
  if (pass === false) return `<span style="color:${pal.vivid};font-weight:bold;">✗</span>`
  return `<span style="color:${pal.mute};font-size:11px;">não avaliado</span>`
}

function scoreBox(label: string, host: string, aeo: number | null, geo: number | null, accent: string): string {
  return `
    <td width="50%" valign="top" style="padding:0 6px;">
      <div style="background:${pal.ink};border:1px solid ${pal.line};border-radius:12px;padding:16px;text-align:center;">
        <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${pal.mute};">${label}</div>
        <div style="font-size:13px;color:${pal.paper};margin:2px 0 12px;word-break:break-all;">${esc(host)}</div>
        <div style="font-size:11px;color:${pal.mute};">AEO</div>
        <div style="font-size:34px;font-weight:800;color:${accent};line-height:1.1;">${fmt(aeo)}</div>
        <div style="font-size:11px;color:${pal.mute};margin-top:8px;">GEO</div>
        <div style="font-size:34px;font-weight:800;color:${accent};line-height:1.1;">${fmt(geo)}</div>
      </div>
    </td>`
}

function trainingCell(blocked: boolean | null): string {
  if (blocked === null) return `<span style="color:${pal.mute};font-size:11px;">não avaliado</span>`
  return blocked
    ? `<span style="color:${pal.paper};font-size:12px;">bloqueia</span>`
    : `<span style="color:${pal.paper};font-size:12px;">permite</span>`
}

const TRAINING_EXPLAIN =
  'Estes robôs coletam conteúdo para treinar modelos de IA. São controles independentes da busca: bloquear ou permitir é uma escolha legítima de proteção do seu conteúdo e não muda se o site aparece nas respostas das IAs. Por isso não entram na nota nem geram recomendação.'

export function trainingHtml(mine: SiteReport, rival: SiteReport): string {
  const a = trainingPolicy(mine.analysis)
  const b = trainingPolicy(rival.analysis)
  const rows = a
    .map(
      (t, i) => `
      <tr>
        <td style="padding:6px;border-bottom:1px solid ${pal.line};font-size:13px;color:${pal.paper};">${esc(t.bot)}</td>
        <td align="center" style="padding:6px;border-bottom:1px solid ${pal.line};width:90px;">${trainingCell(t.blocked)}</td>
        <td align="center" style="padding:6px;border-bottom:1px solid ${pal.line};width:90px;">${trainingCell(b[i]!.blocked)}</td>
      </tr>`,
    )
    .join('')
  return `<h2 style="color:${pal.pure};font-size:17px;margin:0 0 8px;">Política de treinamento de IA</h2>
              <p style="color:${pal.paper};font-size:13px;line-height:1.6;margin:0 0 10px;">${esc(TRAINING_EXPLAIN)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Robô de treinamento</td>
                  <td align="center" style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Você</td>
                  <td align="center" style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Concorrente</td>
                </tr>
                ${rows}
              </table>`
}

export function trainingText(mine: SiteReport, rival: SiteReport): string[] {
  const a = trainingPolicy(mine.analysis)
  const b = trainingPolicy(rival.analysis)
  const w = (x: boolean | null) => (x === null ? 'n/d' : x ? 'bloqueia' : 'permite')
  return ['POLÍTICA DE TREINAMENTO DE IA (informativa, fora da nota)', TRAINING_EXPLAIN, ...a.map((t, i) => `- ${t.bot}: você ${w(t.blocked)} | concorrente ${w(b[i]!.blocked)}`)]
}

export function teaserHtml(t: TeaserResult | null | undefined): string {
  if (!t) return ''
  const c = teaserCopy(t)
  const cta = premiumEnabled()
    ? `<a href="${premiumUrl()}" style="display:inline-block;background:${pal.brand};color:${pal.pure};text-decoration:none;font-weight:bold;font-size:13px;padding:9px 18px;border-radius:8px;">Ver o relatório completo</a>`
    : ''
  return `<div style="background:${pal.ink};border:1px solid ${pal.line};border-radius:12px;padding:18px 20px;margin:0 0 24px;">
                <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${pal.teal};font-weight:bold;margin-bottom:6px;">Teaser</div>
                <h2 style="color:${pal.pure};font-size:17px;margin:0 0 10px;">Sua marca nas respostas das IAs</h2>
                <p style="color:${pal.paper};font-size:14px;line-height:1.6;margin:0 0 8px;">${esc(c.headline)}</p>
                ${c.example ? `<p style="color:${pal.paper};font-size:13px;line-height:1.6;margin:0 0 8px;">${esc(c.example)}</p>` : ''}
                <p style="color:${pal.mute};font-size:12px;line-height:1.5;margin:0 0 ${cta ? '12px' : '0'};">${esc(c.disclaimer)}</p>
                ${cta}
              </div>`
}

export function teaserText(t: TeaserResult | null | undefined): string[] {
  if (!t) return []
  const c = teaserCopy(t)
  return ['TEASER: SUA MARCA NAS RESPOSTAS DAS IAS', c.headline, ...(c.example ? [c.example] : []), c.disclaimer, ...(premiumEnabled() ? [`Relatório completo: ${premiumUrl()}`] : []), '']
}

export function buildAeoHtml({ name, company, mine, rival, teaser }: AeoEmailInput): string {
  const summary = buildExecutiveSummary(company, mine, rival)
  const premiumBlock = premiumEnabled()
    ? `<div style="border:1px solid ${pal.brand};border-radius:12px;padding:16px 18px;margin:0 0 20px;text-align:center;">
                <div style="color:${pal.pure};font-size:15px;font-weight:bold;margin-bottom:6px;">Esta nota mede a prontidão técnica do site. E o que as IAs realmente respondem?</div>
                <div style="color:${pal.paper};font-size:13px;line-height:1.5;margin-bottom:12px;">O relatório Premium consulta ChatGPT, Perplexity, Claude e Gemini com perguntas reais de comprador e mostra quem aparece no seu lugar.</div>
                <a href="${premiumUrl()}" style="display:inline-block;background:${pal.brand};color:${pal.pure};text-decoration:none;font-weight:bold;font-size:13px;padding:10px 20px;border-radius:8px;">Conhecer o relatório Premium</a>
              </div>`
    : ''
  const rows = mine.checks
    .map((c, i) => {
      const r = rival.checks[i]!
      return `
      <tr>
        <td style="padding:8px 6px;border-bottom:1px solid ${pal.line};font-size:13px;color:${pal.paper};">${esc(c.label)}</td>
        <td align="center" style="padding:8px 6px;border-bottom:1px solid ${pal.line};width:70px;">${mark(c.pass)}</td>
        <td align="center" style="padding:8px 6px;border-bottom:1px solid ${pal.line};width:70px;">${mark(r.pass)}</td>
      </tr>`
    })
    .join('')

  const adv = competitorAdvantages(mine, rival)
  const advHtml = adv.length
    ? `<ul style="color:${pal.paper};font-size:14px;line-height:1.6;padding-left:20px;margin:0 0 24px;">${adv
        .map((c) => `<li style="margin-bottom:4px;">${esc(c.label)}</li>`)
        .join('')}</ul>`
    : `<p style="color:${pal.paper};font-size:14px;line-height:1.6;margin:0 0 24px;">Nos itens que conseguimos avaliar, o concorrente não está na sua frente em nenhum ponto. Continue assim.</p>`

  const opps = topOpportunities(mine, 5)
  const oppHtml = opps.length
    ? `<ol style="color:${pal.paper};font-size:14px;line-height:1.6;padding-left:20px;margin:0 0 24px;">${opps
        .map((o) => `<li style="margin-bottom:8px;">${esc(o.tip)}</li>`)
        .join('')}</ol>`
    : `<p style="color:${pal.paper};font-size:14px;line-height:1.6;margin:0 0 24px;">Nenhuma falha encontrada nos itens avaliados.</p>`

  const notEval = mine.analysis.reachable
    ? ''
    : `<p style="color:${pal.warn};font-size:13px;margin:0 0 16px;">Não foi possível acessar a home de ${esc(mine.analysis.host)}: itens dependentes dela aparecem como não avaliados.</p>`
  const notEvalRival = rival.analysis.reachable
    ? ''
    : `<p style="color:${pal.warn};font-size:13px;margin:0 0 16px;">Não foi possível acessar a home de ${esc(rival.analysis.host)}: itens dependentes dela aparecem como não avaliados.</p>`

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;padding:0;background:${pal.ink};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${pal.ink};padding:32px 0;">
      <tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:${pal.card};border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;max-width:100%;">
          <tr>
            <td style="background:${pal.brand};padding:20px 28px;">
              ${logoImgHtml(siteBase()) || `<span style="color:${pal.paper};font-size:13px;letter-spacing:1px;text-transform:uppercase;">${getBrand().name}</span>`}
              <h1 style="color:${pal.pure};font-size:20px;margin:6px 0 0;">Avaliação técnica preliminar de AEO e GEO</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="color:${pal.paper};font-size:15px;line-height:1.5;margin:0 0 4px;">Olá, ${esc(name)}!</p>
              <p style="color:${pal.paper};font-size:15px;line-height:1.5;margin:0 0 20px;">Veja como o site da ${esc(company)} se compara ao do concorrente na leitura por mecanismos de resposta (AEO) e por IAs generativas (GEO). Avaliação técnica preliminar (0 a 100): mede a prontidão técnica do site, não a posição medida nas respostas das IAs.</p>

              <div style="background:${pal.wine};border:1px solid ${pal.brand};border-left:4px solid ${pal.vivid};border-radius:12px;padding:18px 20px;margin:0 0 24px;">
                <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${pal.vivid};font-weight:bold;margin-bottom:6px;">O essencial em 30 segundos</div>
                <h2 style="color:${pal.pure};font-size:17px;margin:0 0 10px;">Resumo para o decisor</h2>
                ${summary.map((t) => `<p style="color:${pal.paper};font-size:14px;line-height:1.6;margin:0 0 8px;">${esc(t)}</p>`).join('')}
              </div>

              ${teaserHtml(teaser)}

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;"><tr>
                ${scoreBox('Seu site', mine.analysis.host, mine.scores.AEO, mine.scores.GEO, pal.vivid)}
                ${scoreBox('Concorrente', rival.analysis.host, rival.scores.AEO, rival.scores.GEO, pal.teal)}
              </tr></table>
              ${notEval}${notEvalRival}

              <h2 style="color:${pal.pure};font-size:17px;margin:0 0 8px;">Onde o concorrente está na sua frente</h2>
              ${advHtml}

              <h2 style="color:${pal.pure};font-size:17px;margin:0 0 8px;">Top oportunidades para o seu site</h2>
              ${oppHtml}

              <h2 style="color:${pal.pure};font-size:17px;margin:0 0 8px;">Comparativo check a check</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Verificação</td>
                  <td align="center" style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Você</td>
                  <td align="center" style="padding:6px;font-size:11px;color:${pal.mute};text-transform:uppercase;">Concorrente</td>
                </tr>
                ${rows}
              </table>

              ${trainingHtml(mine, rival)}

              <p style="color:${pal.mute};font-size:12px;line-height:1.5;margin:0 0 20px;">Avaliação preliminar e automatizada, baseada em leituras públicas da home, do robots.txt, do sitemap e do llms.txt. Ela não substitui uma auditoria completa e pode não captar regras aplicadas por firewall ou conteúdo carregado só por JavaScript. Pesos: AEO (title 10, meta 10, canonical 5, noindex 10, H1 5, JSON-LD 15, FAQ 15, schema de oferta 10, sitemap 10, HTTPS 5, www 5) e GEO (robôs de busca de IA 45, llms.txt 15, Organization 12, sameAs 8, WebSite 4, texto acessível 10, noindex 6). Itens não avaliados ficam fora do cálculo.</p>

              ${premiumBlock}

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
                <td align="center">
                  <a href="${getBrand().diagnosticUrl}" style="color:${pal.paper};font-size:13px;text-decoration:underline;">Quer ir além? Conheça o diagnóstico comercial completo do ${getBrand().upsellOwner}</a>
                </td>
              </tr></table>${partnershipHtml()}
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}

export function buildAeoText({ name, company, mine, rival, teaser }: AeoEmailInput): string {
  const adv = competitorAdvantages(mine, rival)
  const opps = topOpportunities(mine, 5)
  return [
    `Olá, ${name}!`,
    '',
    'RESUMO PARA O DECISOR',
    ...buildExecutiveSummary(company, mine, rival),
    '',
    ...teaserText(teaser),
    'Avaliação técnica preliminar de AEO e GEO (0 a 100): mede a prontidão técnica do site, não a posição medida nas respostas das IAs.',
    `Seu site (${mine.analysis.host}): AEO ${fmt(mine.scores.AEO)} | GEO ${fmt(mine.scores.GEO)}`,
    `Concorrente (${rival.analysis.host}): AEO ${fmt(rival.scores.AEO)} | GEO ${fmt(rival.scores.GEO)}`,
    '',
    'Onde o concorrente está na sua frente:',
    ...(adv.length ? adv.map((c) => `- ${c.label}`) : ['- Em nenhum item avaliado.']),
    '',
    'Top oportunidades:',
    ...(opps.length ? opps.map((o, i) => `${i + 1}. ${o.tip}`) : ['Nenhuma falha encontrada.']),
    '',
    ...trainingText(mine, rival),
    '',
    'Avaliação preliminar e automatizada; não substitui uma auditoria completa.',
    ...(premiumEnabled() ? [`Relatório Premium (o que as IAs realmente respondem sobre sua empresa): ${premiumUrl()}`] : []),
    `Diagnóstico comercial completo: ${getBrand().diagnosticUrl}`,
    ...(getBrand().partnership ? ['', getBrand().partnership!] : []),
  ].join('\n')
}

let client: Resend | null = null
function getClient(): Resend {
  if (client) return client
  const key = (process.env.RESEND_API_KEY || '').trim()
  if (!key) throw new Error('RESEND_API_KEY nao configurada.')
  client = new Resend(key)
  return client
}

export const REPORT_CC = getBrand().reportCc

export async function sendAeoEmail(
  to: string,
  input: AeoEmailInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    const from = (process.env.RESEND_FROM || '').trim() || getBrand().from
    const { data, error } = await getClient().emails.send({
      from,
      to,
      cc: to.toLowerCase() === REPORT_CC ? undefined : [REPORT_CC],
      subject: buildAeoSubject(input.mine),
      html: buildAeoHtml(input),
      text: buildAeoText(input),
      ...replyToField(),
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
