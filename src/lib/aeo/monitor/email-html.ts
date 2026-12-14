import { colorMap, pal } from '../brand'
import type { RoundComparison, Crossing } from './compare'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const C = colorMap({ card: 'card', line: 'line', mute: 'mute', txt: 'paper', red: 'vivid', dark: 'brand', teal: 'teal' })

const p = (t: string, extra = '') => `<p style="color:${C.txt};font-size:14px;line-height:1.6;margin:0 0 8px;${extra}">${t}</p>`
const btn = (href: string, label: string, bg: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${pal.pure};text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:8px;">${esc(label)}</a>`

/** "subiu 5 pontos", "caiu 1 ponto", "estável". */
export function deltaText(d: number | null): string {
  if (d === null) return 'novo'
  if (d === 0) return 'estável'
  const n = Math.abs(d)
  return `${d > 0 ? 'subiu' : 'caiu'} ${n} ${n === 1 ? 'ponto' : 'pontos'}`
}

export function monthLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'long', year: 'numeric' })
}
export function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

export function alertTitle(company: string, o: Crossing): string {
  return `${o.label} passou a ${company} nas respostas das IAs`
}

export function alertBlock(company: string, overtakes: Crossing[], prevDate: string | null): string {
  if (!overtakes.length) return ''
  const items = overtakes
    .map(
      (o) => `<div style="margin:0 0 10px;">
        <div style="font-size:15px;color:${pal.pure};font-weight:bold;">${esc(alertTitle(company, o))}</div>
        <div style="font-size:13px;color:${C.txt};line-height:1.6;margin-top:2px;">${prevDate ? `Na medição de ${esc(prevDate)}, ` : 'Antes, '}a ${esc(company)} tinha ${o.prevClientSharePct}% das citações e ${esc(o.label)} tinha ${o.prevSharePct}%. Agora são ${o.clientSharePct}% contra ${o.sharePct}%.</div>
      </div>`,
    )
    .join('')
  return `<div style="background:${pal.wine};border:1px solid ${C.dark};border-left:4px solid ${C.red};border-radius:12px;padding:16px 18px;margin:0 0 16px;">
    <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.red};font-weight:bold;margin-bottom:8px;">Alerta de ultrapassagem</div>
    ${items}
    <div style="font-size:13px;color:${C.txt};line-height:1.6;">Veja abaixo, na seção "Onde o concorrente aparece e você não", as perguntas em que ${overtakes.length > 1 ? 'eles aparecem' : 'ele aparece'} no seu lugar, e o plano de ação para recuperar a posição.</div>
  </div>`
}

function passedBlock(company: string, passed: Crossing[]): string {
  if (!passed.length) return ''
  const names = passed.map((o) => o.label).join(', ')
  return `<div style="border:1px solid ${C.line};border-left:4px solid ${C.teal};border-radius:12px;padding:12px 16px;margin:0 0 16px;">
    ${p(`<b style="color:${pal.pure};">Boa notícia:</b> a ${esc(company)} passou ${passed.length > 1 ? 'os concorrentes' : 'o concorrente'} ${esc(names)} nas respostas das IAs neste mês.`, 'margin:0;')}
  </div>`
}

function evolutionTable(c: RoundComparison, company: string): string {
  const head = ['Marca', 'Mês anterior', 'Agora', 'Variação']
    .map((t, i) => `<td align="${i === 0 ? 'left' : 'center'}" style="padding:6px;font-size:11px;color:${C.mute};text-transform:uppercase;">${t}</td>`)
    .join('')
  const rows = c.deltas
    .map((d) => {
      const color = d.trend === 'up' ? C.teal : d.trend === 'down' ? C.red : C.mute
      const cell = (inner: string, align = 'center') => `<td align="${align}" style="padding:8px 6px;border-bottom:1px solid ${C.line};font-size:13px;color:${C.txt};">${inner}</td>`
      return `<tr>${cell(`<b style="${d.isClient ? `color:${C.red}` : ''}">${esc(d.label)}${d.isClient ? ' (você)' : ''}</b>`, 'left')}${cell(d.prevSharePct === null ? 'n/d' : `${d.prevSharePct}%`)}${cell(`<b>${d.sharePct}%</b>`)}${cell(`<span style="color:${color};font-weight:bold;">${esc(deltaText(d.shareDelta))}</span>`)}</tr>`
    })
    .join('')
  return `<div style="margin:0 0 16px;">
    <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.red};font-weight:bold;margin-bottom:4px;">Evolução desde a última medição</div>
    <div style="font-size:12px;color:${C.mute};margin-bottom:4px;">Fatia de citações (share of voice) de cada marca nas respostas das IAs. A ${esc(company)} está em ${c.clientRank}º de ${c.totalBrands}${c.prevClientRank ? ` (antes: ${c.prevClientRank}º)` : ''}.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${head}</tr>${rows}</table>
  </div>`
}

export interface PrefaceInput {
  name: string
  company: string
  comparison: RoundComparison | null
  prevDate: string | null
  evolutionUrl: string
  manageUrl: string
}

/** Abertura do e-mail mensal: saudacao, alerta (se houver), evolucao e links de pagina/assinatura. HTML ja escapado. */
export function renderMonitorPreface(i: PrefaceInput): string {
  const c = i.comparison
  const intro = c?.hasPrevious
    ? `Olá, ${esc(i.name)}! Sua medição mensal do Monitor AEO e GEO está pronta. Abaixo, o que mudou desde a última; o relatório completo deste mês vem logo depois.`
    : `Olá, ${esc(i.name)}! Sua primeira medição do Monitor AEO e GEO está pronta. Ela é o seu ponto de partida: a cada mês medimos de novo e mostramos aqui o que subiu, o que caiu e se alguém passou você.`
  return `${p(intro)}
    ${c ? alertBlock(i.company, c.overtakes, i.prevDate) : ''}
    ${c ? passedBlock(i.company, c.passed) : ''}
    ${c?.hasPrevious ? evolutionTable(c, i.company) : ''}
    <p style="margin:0 0 6px;">${btn(i.evolutionUrl, 'Ver a evolução mês a mês', C.dark)}</p>
    <p style="color:${C.mute};font-size:12px;line-height:1.5;margin:0 0 18px;">Para ver a cobrança ou cancelar a assinatura quando quiser: <a href="${esc(i.manageUrl)}" style="color:${C.txt};text-decoration:underline;">gerenciar assinatura</a>.</p>`
}

export function renderMonitorText(i: PrefaceInput & { reportUrl: string; pdfUrl: string }): string {
  const c = i.comparison
  const lines: string[] = [`Olá, ${i.name}! Sua medição do Monitor AEO e GEO de ${i.company} está pronta.`, '']
  if (c?.overtakes.length) {
    for (const o of c.overtakes) {
      lines.push(`ALERTA: ${alertTitle(i.company, o)}.`)
      lines.push(`Antes: ${i.company} ${o.prevClientSharePct}% x ${o.label} ${o.prevSharePct}%. Agora: ${o.clientSharePct}% x ${o.sharePct}%.`)
    }
    lines.push('')
  }
  if (c?.hasPrevious) {
    lines.push('EVOLUÇÃO (share of voice)')
    for (const d of c.deltas) lines.push(`- ${d.label}${d.isClient ? ' (você)' : ''}: ${d.prevSharePct ?? 'n/d'}% -> ${d.sharePct}% (${deltaText(d.shareDelta)})`)
    lines.push('')
  }
  lines.push(`Relatório completo: ${i.reportUrl}`, `PDF: ${i.pdfUrl}`, `Evolução mês a mês: ${i.evolutionUrl}`, `Gerenciar ou cancelar a assinatura: ${i.manageUrl}`)
  return lines.join('\n')
}
