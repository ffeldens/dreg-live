import { FULL_DIAGNOSIS_URL } from '../../diagnosis-copy'
import type { ActionItem, ReportData, SovRow } from './types'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const C = { bg: '#0C0C0C', card: '#121316', line: '#1F2124', mute: '#54595F', txt: '#FAFAFA', red: '#FA0100', dark: '#AF0002', teal: '#6AD1D2' }
const COLORS = ['#FA0100', '#6AD1D2', '#F5B642', '#9B8CFF']

const h2 = (t: string) => `<h2 style="color:#FFFFFF;font-size:17px;margin:28px 0 8px;">${esc(t)}</h2>`
const p = (t: string, extra = '') => `<p style="color:${C.txt};font-size:14px;line-height:1.6;margin:0 0 8px;${extra}">${esc(t)}</p>`
const small = (t: string) => `<p style="color:${C.mute};font-size:12px;line-height:1.5;margin:0 0 12px;">${t}</p>`
const th = (t: string, align = 'left') => `<td align="${align}" style="padding:6px;font-size:11px;color:${C.mute};text-transform:uppercase;">${esc(t)}</td>`
const td = (inner: string, align = 'left', extra = '') =>
  `<td align="${align}" style="padding:8px 6px;border-bottom:1px solid ${C.line};font-size:13px;color:${C.txt};${extra}">${inner}</td>`

function bar(pct: number, color: string): string {
  return `<div style="background:${C.line};border-radius:4px;height:10px;width:100%;"><div style="background:${color};border-radius:4px;height:10px;width:${Math.max(pct, 1)}%;"></div></div>`
}

function scoreboard(data: ReportData): string {
  const rows = data.overall
    .map((r: SovRow, i) => {
      const mine = r.key === 'client'
      return `<tr>
        ${td(`<b style="${mine ? `color:${C.red}` : ''}">${esc(r.label)}${mine ? ' (você)' : ''}</b><br><span style="color:${C.mute};font-size:11px;">${esc(r.host)}</span>`, 'left', 'width:34%;')}
        ${td(`${bar(r.presencePct, COLORS[i % 4]!)}<span style="font-size:11px;color:${C.mute};">${r.presencePct}% das respostas (${r.mentioned}/${r.total})</span>`, 'left', 'width:46%;')}
        ${td(`<b style="font-size:18px;">${r.sharePct}%</b>`, 'center')}
      </tr>`
    })
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Marca')}${th('Presença nas respostas')}${th('Share of voice', 'center')}</tr>${rows}</table>`
}

function perEngineTable(data: ReportData): string {
  const head = data.perEngine.map((e) => th(e.engine.label, 'center')).join('')
  const rows = data.brands
    .map((b) => {
      const cells = data.perEngine
        .map((e) => {
          const r = e.rows.find((x) => x.key === b.key)!
          return td(e.valid ? `${r.presencePct}%` : 'n/d', 'center')
        })
        .join('')
      return `<tr>${td(esc(b.label) + (b.key === 'client' ? ' (você)' : ''))}${cells}</tr>`
    })
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Presença por motor')}${head}</tr>${rows}</table>`
}

function engineLine(data: ReportData): string {
  return data.engines
    .map((e) => `<b>${esc(e.label)}</b> (${esc(e.model)}, ${e.search ? 'com busca web ativa' : 'respondeu de memória, sem busca web'})`)
    .join('; ')
}

function matrixTable(data: ReportData): string {
  const head = data.brands.map((b) => th(b.label, 'center')).join('')
  const rows = data.matrix
    .map((m) => {
      const cells = data.brands
        .map((b) => {
          const c = m.cells[b.key]!
          if (!c.of) return td('<span style="color:#54595F">n/d</span>', 'center')
          const color = c.hits === 0 ? C.mute : b.key === 'client' ? C.red : C.teal
          return td(`<b style="color:${color}">${c.hits}/${c.of}</b>`, 'center', 'width:64px;')
        })
        .join('')
      return `<tr>${td(`<span style="color:${C.mute};font-size:10px;text-transform:uppercase;">${esc(m.stage)}</span><br>${esc(m.text)}`)}${cells}</tr>`
    })
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Pergunta do comprador')}${head}</tr>${rows}</table>`
}

function techTable(data: ReportData): string {
  const rows = data.tech
    .map((t) =>
      `<tr>${td(`${esc(t.label)}<br><span style="color:${C.mute};font-size:11px;">${esc(t.host)}${t.reachable ? '' : ' (site inacessível)'}</span>`)}${td(t.aeo === null ? 'n/d' : String(t.aeo), 'center')}${td(t.geo === null ? 'n/d' : String(t.geo), 'center')}</tr>`,
    )
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Site')}${th('AEO', 'center')}${th('GEO', 'center')}</tr>${rows}</table>`
}

const mark = (v: boolean | null) =>
  v === true ? `<b style="color:${C.teal}">✓</b>` : v === false ? `<b style="color:${C.red}">✗</b>` : `<span style="color:${C.mute};font-size:11px;">n/d</span>`

function checksTable(data: ReportData): string {
  const rivals = data.brands.filter((b) => b.key !== 'client')
  const head = th('Você', 'center') + rivals.map((r) => th(r.label, 'center')).join('')
  const rows = data.techChecks
    .map((c) => `<tr>${td(esc(c.label))}${td(mark(c.client), 'center')}${rivals.map((r) => td(mark(c.rivals[r.key] ?? null), 'center')).join('')}</tr>`)
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Verificação técnica (robôs de busca, schema, FAQ...)')}${head}</tr>${rows}</table>`
}

function trainingTable(data: ReportData): string {
  if (!data.training.length) return ''
  const head = data.brands.map((b) => th(b.label, 'center')).join('')
  const w = (v: boolean | null) => (v === null ? 'n/d' : v ? 'bloqueia' : 'permite')
  const rows = data.training
    .map((t) => `<tr>${td(esc(t.bot))}${data.brands.map((b) => td(w(t.blocked[b.key] ?? null), 'center')).join('')}</tr>`)
    .join('')
  return `${h2('Política de treinamento de IA')}
    ${p('Estes robôs coletam conteúdo para treinar modelos de IA. São controles independentes da busca: bloquear ou permitir é uma escolha legítima de proteção do seu conteúdo e não muda se o site aparece nas respostas das IAs. Por isso não entram na nota nem geram recomendação.')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Robô de treinamento')}${head}</tr>${rows}</table>`
}

const PRIO: Record<ActionItem['priority'], string> = { alta: C.red, media: '#F5B642', baixa: C.mute }

function plan(items: ActionItem[], empty: string): string {
  if (!items.length) return p(empty)
  return items
    .map(
      (a, i) => `<div style="border:1px solid ${C.line};border-left:4px solid ${PRIO[a.priority]};border-radius:8px;padding:12px 14px;margin:0 0 10px;">
        <div style="font-size:11px;color:${PRIO[a.priority]};text-transform:uppercase;font-weight:bold;">${i + 1}. Prioridade ${a.priority === 'media' ? 'média' : a.priority}</div>
        <div style="font-size:14px;color:#FFFFFF;font-weight:bold;margin:2px 0 4px;">${esc(a.title)}</div>
        <div style="font-size:13px;color:${C.txt};line-height:1.5;">${esc(a.why)}</div>
        <div style="font-size:13px;color:${C.txt};line-height:1.5;margin-top:4px;"><b>Como:</b> ${esc(a.how)}</div>
      </div>`,
    )
    .join('')
}

export interface RenderOpts {
  /** 'email' = com saudacao e link; 'page' = versao online */
  variant: 'email' | 'page'
  name?: string
  reportUrl?: string
  upsellUrl?: string
}

export function renderReport(data: ReportData, o: RenderOpts): string {
  const date = new Date(data.generatedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const highlights = data.highlights.length
    ? data.highlights
        .map(
          (h) => `<div style="border:1px solid ${C.line};border-radius:8px;padding:12px 14px;margin:0 0 10px;">
          <div style="font-size:13px;color:#FFFFFF;font-weight:bold;">${esc(h.question)}</div>
          <div style="font-size:12px;color:${C.mute};margin:2px 0 6px;">${esc(h.engine)}: aparecem ${esc(h.appeared.join(', '))}; a ${esc(data.company)} não aparece.</div>
          <div style="font-size:13px;color:${C.txt};line-height:1.5;font-style:italic;">"${esc(h.excerpt)}"</div>
        </div>`,
        )
        .join('')
    : p('Nenhuma pergunta em que concorrentes aparecem e você não.')

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Relatório Premium AEO e GEO: ${esc(data.host)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:24px 0;"><tr><td align="center">
<table role="presentation" width="680" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;max-width:100%;">
  <tr><td style="background:${C.dark};padding:20px 28px;">
    <span style="color:${C.txt};font-size:13px;letter-spacing:1px;text-transform:uppercase;">Sales Club</span>
    <h1 style="color:#FFFFFF;font-size:21px;margin:6px 0 0;">Relatório Premium de visibilidade em IAs</h1>
    <div style="color:#FFD0D0;font-size:12px;margin-top:4px;">${esc(data.company)} · ${esc(data.host)} · ${esc(date)}</div>
  </td></tr>
  <tr><td style="padding:28px;">
    ${o.variant === 'email' ? p(`Olá, ${o.name ?? ''}! Seu relatório está pronto. Abaixo o essencial; a versão online completa fica sempre disponível${o.reportUrl ? ` em ${o.reportUrl}` : ''}.`) : ''}
    ${o.variant === 'email' && o.reportUrl ? `<p style="margin:0 0 18px;"><a href="${esc(o.reportUrl)}" style="display:inline-block;background:${C.dark};color:#FFFFFF;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:8px;">Abrir relatório online</a></p>` : ''}

    <div style="background:#350001;border:1px solid ${C.dark};border-left:4px solid ${C.red};border-radius:12px;padding:18px 20px;margin:0 0 8px;">
      <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.red};font-weight:bold;margin-bottom:6px;">Resumo para o decisor</div>
      ${data.summary.map((t) => p(t)).join('')}
    </div>

    ${h2('Placar: quem as IAs citam quando o comprador pergunta')}
    ${small(`Perguntas reais de comprador feitas aos motores de IA. <b>Presença</b> = % das respostas que citam a marca. <b>Share of voice</b> = fatia da marca no total de citações entre as ${data.brands.length} marcas. Motores: ${engineLine(data)}.`)}
    ${scoreboard(data)}
    <div style="height:14px;"></div>
    ${perEngineTable(data)}
    ${data.failedAnswers ? small(`${data.failedAnswers} de ${data.totalAnswers} consultas falharam e ficaram fora do cálculo.`) : ''}

    ${h2('Onde o concorrente aparece e você não')}
    ${highlights}

    ${h2('Pergunta por pergunta')}
    ${small('Cada célula mostra em quantos motores a marca foi citada naquela pergunta.')}
    ${matrixTable(data)}

    ${h2('Comparativo técnico dos sites')}
    ${small('Avaliação técnica preliminar (0 a 100): mede a prontidão técnica do site para AEO e GEO, não a posição medida nas respostas (essa está no placar acima).')}
    ${techTable(data)}
    <div style="height:14px;"></div>
    ${checksTable(data)}
    ${trainingTable(data)}

    ${h2('Plano de ação: trilha de conteúdo')}
    ${plan(data.contentPlan, 'Sem lacunas de conteúdo relevantes nesta rodada.')}
    ${h2('Plano de ação: trilha técnica')}
    ${plan(data.techPlan, 'Nenhuma falha técnica encontrada nos itens avaliados.')}

    ${small(`<b>Método.</b> Entendemos o seu negócio a partir do seu site (${esc(data.profile.category)}; público: ${esc(data.profile.audience)}), geramos ${data.matrix.length} perguntas que um comprador faria a uma IA, e consultamos cada motor com cada pergunta. A menção é detectada pelo nome da marca e pelo domínio nas citações. Respostas de IA variam de uma consulta para outra: leia o resultado como retrato do momento (${esc(date)}), não como número exato. A análise técnica usa leituras públicas da home, do robots.txt, do sitemap e do llms.txt, e não substitui uma auditoria completa.`)}
    ${o.upsellUrl ? `<p style="text-align:center;margin:18px 0 0;"><a href="${esc(o.upsellUrl)}" style="color:${C.txt};font-size:13px;text-decoration:underline;">Quer executar o plano com apoio do Sales Club? Conheça o diagnóstico comercial completo</a></p>` : ''}
  </td></tr>
</table></td></tr></table></body></html>`
}

export function renderReportText(data: ReportData, name: string, url: string): string {
  const me = data.overall.find((r) => r.key === 'client')
  return [
    `Olá, ${name}! Seu Relatório Premium AEO e GEO está pronto.`,
    `Versão online completa: ${url}`,
    '',
    'RESUMO PARA O DECISOR',
    ...data.summary,
    '',
    'PLACAR (presença nas respostas / share of voice)',
    ...data.overall.map((r) => `- ${r.label}${r === me ? ' (você)' : ''}: ${r.presencePct}% / ${r.sharePct}%`),
    '',
    `Motores: ${data.engines.map((e) => `${e.label} (${e.search ? 'com busca' : 'de memória'})`).join(', ')}`,
    `Diagnóstico comercial completo: ${FULL_DIAGNOSIS_URL}`,
  ].join('\n')
}
