import { chartColors, colorMap, getBrand, pal } from '../brand'
import { reportUrl } from '../premium/config'
import { buildSeries, compareRounds, type SeriesBrand, type SeriesPoint } from './compare'
import { alertBlock, dateLabel, deltaText } from './email-html'
import type { RoundRow, SubscriptionRow } from './types'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const C = colorMap({ bg: 'ink', card: 'card', line: 'line', mute: 'dim2', txt: 'paper', red: 'vivid', dark: 'brand', teal: 'teal' })

const h2 = (t: string) => `<h2 style="color:${pal.pure};font-size:17px;margin:28px 0 8px;">${esc(t)}</h2>`
const small = (t: string) => `<p style="color:${C.mute};font-size:12px;line-height:1.5;margin:0 0 12px;">${t}</p>`
const th = (t: string, align = 'left') => `<td align="${align}" style="padding:6px;font-size:11px;color:${C.mute};text-transform:uppercase;">${esc(t)}</td>`
const td = (inner: string, align = 'left', extra = '') =>
  `<td align="${align}" style="padding:8px 6px;border-bottom:1px solid ${C.line};font-size:13px;color:${C.txt};${extra}">${inner}</td>`
const btn = (href: string, label: string, bg: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${pal.pure};text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:8px;">${esc(label)}</a>`

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })

export type ChartMetric = 'share' | 'presence'
const METRIC_LABEL: Record<ChartMetric, string> = { share: 'share of voice', presence: 'presença nas respostas' }

/** Grafico de linhas em SVG puro (sem lib): share of voice ou presenca por marca ao longo das rodadas. */
export function lineChart(brands: SeriesBrand[], points: SeriesPoint[], metric: ChartMetric = 'share'): string {
  if (!points.length) return ''
  const W = 640
  const H = 220
  const padL = 36
  const padR = 12
  const padT = 12
  const padB = 28
  const iw = W - padL - padR
  const ih = H - padT - padB
  const max = Math.max(20, ...points.flatMap((p) => Object.values(p[metric])))
  const top = Math.ceil(max / 10) * 10
  const x = (i: number) => padL + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => padT + ih - (v / top) * ih
  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const v = Math.round(top * f)
      return `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="${C.line}"/><text x="${padL - 6}" y="${y(v) + 3}" font-size="10" fill="${C.mute}" text-anchor="end">${v}%</text>`
    })
    .join('')
  const xlabels = points
    .map((p, i) => `<text x="${x(i)}" y="${H - 8}" font-size="10" fill="${C.mute}" text-anchor="middle">${esc(shortDate(p.at))}</text>`)
    .join('')
  const lines = brands
    .map((b, bi) => {
      const color = chartColors()[bi % 4]!
      const pts = points.map((p, i) => (p[metric][b.host] === undefined ? null : { x: x(i), y: y(p[metric][b.host]!), v: p[metric][b.host]! }))
      const path = pts.filter(Boolean).map((q) => `${q!.x},${q!.y}`).join(' ')
      const dots = pts
        .map((q, i) => (q ? `<circle cx="${q.x}" cy="${q.y}" r="${b.isClient ? 4 : 3}" fill="${color}"><title>${esc(b.label)}, ${esc(shortDate(points[i]!.at))}: ${q.v}%</title></circle>` : ''))
        .join('')
      return `<polyline points="${path}" fill="none" stroke="${color}" stroke-width="${b.isClient ? 3 : 2}" stroke-linejoin="round"/>${dots}`
    })
    .join('')
  const legend = brands
    .map((b, bi) => `<span style="display:inline-block;margin:0 14px 4px 0;font-size:12px;color:${C.txt};"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${chartColors()[bi % 4]};margin-right:6px;"></span>${esc(b.label)}${b.isClient ? ' (você)' : ''}</span>`)
    .join('')
  return `<div style="margin:0 0 6px;">${legend}</div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Evolução de ${METRIC_LABEL[metric]} por marca, medição a medição" style="max-width:100%;height:auto;">${grid}${xlabels}${lines}</svg>`
}

export interface EvolutionOpts {
  portalHref: string
}

const STATUS_LABEL: Record<string, string> = {
  done: 'Concluído',
  failed: 'Com problema, nossa equipe já foi avisada',
  processing: 'Em andamento',
  paid: 'Na fila',
  pending_payment: 'Na fila',
}

/** Pagina de evolucao do assinante (/aeo-geo/m/<token>): placar atual x anterior, serie por rodada e lista de relatorios. */
export function renderEvolution(sub: SubscriptionRow, rounds: RoundRow[], o: EvolutionOpts): string {
  const done = rounds.filter((r) => r.status === 'done' && r.report)
  const reports = done.map((r) => r.report!)
  const cur = reports.at(-1) ?? null
  const prev = reports.length > 1 ? reports.at(-2)! : null
  const cmp = cur ? compareRounds(prev, cur) : null
  const { brands, points } = buildSeries(reports)

  const statusLine =
    sub.status === 'canceled'
      ? `<b style="color:${C.red};">Assinatura cancelada</b>${sub.canceled_at ? ` em ${esc(dateLabel(sub.canceled_at))}` : ''}. As medições mensais pararam; os relatórios já gerados continuam abaixo.`
      : sub.status === 'past_due'
        ? `<b style="color:${pal.gold};">Pagamento pendente.</b> As medições mensais ficam em pausa até a cobrança ser regularizada.`
        : sub.cancel_at
          ? `<b style="color:${pal.gold};">Cancelamento agendado</b> para ${esc(dateLabel(sub.cancel_at))}. Você segue com acesso até lá.`
          : `<b style="color:${C.teal};">Assinatura ativa.</b>${sub.next_run_at ? ` Próxima medição: ${esc(dateLabel(sub.next_run_at))}.` : ''}`

  const arrow = (d: number | null) => {
    if (!cmp?.hasPrevious) return ''
    const color = d === null ? C.mute : d >= 1 ? C.teal : d <= -1 ? C.red : C.mute
    const mark = d === null ? '' : d >= 1 ? '&#9650; ' : d <= -1 ? '&#9660; ' : '= '
    return `<br><span style="color:${color};font-size:11px;font-weight:bold;">${mark}${esc(deltaText(d))}</span>`
  }
  const leaderboard = cmp
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Marca')}${th('Presença', 'center')}${th('Share of voice', 'center')}${th('Posição', 'center')}</tr>
      ${[...cmp.deltas]
        .sort((x, y) => x.rank - y.rank)
        .map((d) => {
          const rank = d.prevRank && d.prevRank !== d.rank ? `${d.rank}º (antes ${d.prevRank}º)` : `${d.rank}º`
          const bg = d.isClient ? `background:${pal.deep};` : ''
          return `<tr>${td(`<b style="${d.isClient ? `color:${C.red}` : ''}">${esc(d.label)}${d.isClient ? ' (você)' : ''}</b><br><span style="color:${C.mute};font-size:11px;">${esc(d.host)}</span>`, 'left', bg)}${td(`<b style="font-size:18px;">${d.presencePct}%</b>${arrow(d.presenceDelta)}`, 'center', bg)}${td(`<b style="font-size:18px;">${d.sharePct}%</b>${arrow(d.shareDelta)}`, 'center', bg)}${td(rank, 'center', bg)}</tr>`
        })
        .join('')}</table>
      ${small(`<b>Presença</b> = % das respostas das IAs que citam a marca. <b>Share of voice</b> = fatia da marca nas citações entre as marcas comparadas. ${prev ? `Variação entre as duas últimas medições (${esc(dateLabel(prev.generatedAt))} e ${esc(dateLabel(cur!.generatedAt))}).` : 'Esta é a primeira medição: a comparação aparece a partir do próximo mês.'}`)}`
    : `<p style="color:${C.txt};font-size:14px;">A primeira medição ainda está sendo gerada. Ela chega por e-mail em até 30 minutos e esta página se atualiza com o resultado.</p>`

  const alert = cmp && cur ? alertBlock(sub.company, cmp.overtakes, prev ? dateLabel(prev.generatedAt) : null) : ''

  const sent = cur?.sentiment?.find((x) => x.key === 'client')
  const sentimentLine = !sent
    ? ''
    : sent.sufficient
      ? `<p style="color:${C.txt};font-size:14px;line-height:1.6;margin:14px 0 0;"><b>Sentimento nas respostas das IAs (última medição):</b> <b style="color:${C.teal};">${sent.positivePct}% positivo</b>, ${sent.neutralPct}% neutro, <b style="color:${sent.negativePct ? C.red : C.txt};">${sent.negativePct}% negativo</b>, em ${sent.analyzed} menções.</p>${small('Classificado por IA sobre as respostas coletadas na medição; amostra pequena, não é pesquisa de reputação.')}`
      : `<p style="color:${C.mute};font-size:13px;line-height:1.6;margin:14px 0 0;">Sentimento: menções insuficientes para classificar na última medição.</p>`

  const list = [...rounds]
    .reverse()
    .map((r) => {
      const me = r.report?.overall.find((x) => x.key === 'client')
      return `<tr>${td(esc(dateLabel(r.report?.generatedAt ?? r.createdAt)))}${td(r.status === 'done' && me ? `${me.sharePct}% de share of voice` : esc(STATUS_LABEL[r.status] ?? r.status))}${td(r.status === 'done' ? `<a href="${esc(reportUrl(r.reportToken))}" style="color:${C.teal};">Abrir relatório completo</a>` : '', 'right')}</tr>`
    })
    .join('')

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">${!cur && sub.status === 'active' ? '<meta http-equiv="refresh" content="45">' : ''}<title>Monitor AEO e GEO: evolução de ${esc(sub.company)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:24px 0;"><tr><td align="center">
<table role="presentation" width="720" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;max-width:100%;">
  <tr><td style="background:${C.dark};padding:20px 28px;">
    <div style="color:${C.txt};font-size:15px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;">${getBrand().name} · Monitor AEO e GEO</div>
    <h1 style="color:${pal.pure};font-size:21px;margin:6px 0 0;">Evolução da visibilidade em IAs</h1>
    <div style="color:${pal.soft};font-size:12px;margin-top:4px;">${esc(sub.company)} · ${esc(sub.site_url)}</div>
  </td></tr>
  <tr><td style="padding:28px;">
    <p style="color:${C.txt};font-size:14px;line-height:1.6;margin:0 0 14px;">${statusLine}</p>
    ${alert}
    ${h2('Placar da última medição')}
    ${leaderboard}
    ${sentimentLine}
    ${points.length ? `${h2('Tendência da presença')}${points.length > 1 ? small('Presença de cada marca (% das respostas que a citam) em cada medição. Respostas de IA variam de uma consulta para outra: pequenas oscilações são normais, o que importa é a tendência.') : small('A tendência aparece a partir da 2ª medição. Por enquanto o gráfico mostra o ponto de partida de cada marca.')}${lineChart(brands, points, 'presence')}` : ''}
    ${points.length > 1 ? `${h2('Evolução do share of voice')}${small('Fatia de cada marca nas citações das IAs em cada medição.')}${lineChart(brands, points, 'share')}` : ''}
    ${h2('Relatórios de cada mês')}
    ${rounds.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Medição')}${th('Resultado')}${th('', 'right')}</tr>${list}</table>` : `<p style="color:${C.mute};font-size:13px;">Nenhuma medição ainda.</p>`}
    <div style="margin:28px 0 0;">${btn(o.portalHref, 'Gerenciar ou cancelar a assinatura', C.dark)}</div>
    <p style="color:${C.mute};font-size:12px;line-height:1.5;margin:10px 0 0;">Cobrança, forma de pagamento e cancelamento ficam no portal seguro do Stripe. Guarde o endereço desta página: ele é só seu.</p>
  </td></tr>
</table></td></tr></table></body></html>`
}
