import { chartColors, colorMap, getBrand, logoImgHtml, pal } from '../brand'
import { siteBase } from './config'
import type { ActionItem, BrandSentiment, ReportData, SovRow } from './types'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const C = colorMap({ bg: 'ink', card: 'card', line: 'line', mute: 'mute', txt: 'paper', red: 'vivid', dark: 'brand', teal: 'teal' })

const h2 = (t: string) => `<h2 style="color:${pal.pure};font-size:17px;margin:28px 0 8px;">${esc(t)}</h2>`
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
        ${td(`${bar(r.presencePct, chartColors()[i % 4]!)}<span style="font-size:11px;color:${C.mute};">${r.presencePct}% das respostas (${r.mentioned}/${r.total})</span>`, 'left', 'width:46%;')}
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

/** Subsecao "ordem de citacao". Omitida em relatorios antigos (sem `position`). */
export function positionSection(data: ReportData): string {
  const pos = data.position
  if (!pos?.length) return ''
  const n = data.brands.length
  const ord = (i: number) => `${i + 1}ª`
  const me = pos.find((r) => r.key === 'client')
  const headline = me
    ? `Quando a ${data.company} aparece no texto de uma resposta, ela é a 1ª marca citada em ${me.dist[0]}% das vezes (${me.appearances} ${me.appearances === 1 ? 'resposta' : 'respostas'}), com posição média de ${String(me.avgRank).replace('.', ',')}ª entre as ${n} marcas.`
    : `A ${data.company} não foi citada no texto de nenhuma resposta, então não há posição a medir para ela. A tabela mostra a ordem de citação dos concorrentes.`
  const head = Array.from({ length: n }, (_, i) => th(`Como ${ord(i)}`, 'center')).join('')
  const rows = pos
    .map((r) => {
      const mine = r.key === 'client'
      const cells = r.dist.map((d, i) => td(d ? `<b style="${i === 0 ? `color:${C.teal}` : ''}">${d}%</b>` : `<span style="color:${C.mute}">0%</span>`, 'center')).join('')
      return `<tr>${td(`<b style="${mine ? `color:${C.red}` : ''}">${esc(r.label)}${mine ? ' (você)' : ''}</b>`)}${td(String(r.appearances), 'center')}${td(`<b>${String(r.avgRank).replace('.', ',')}ª</b>`, 'center')}${cells}</tr>`
    })
    .join('')
  return `<div class="nb">
    <h3 style="color:${pal.pure};font-size:14px;margin:22px 0 6px;">Em que ordem cada marca é citada</h3>
    ${p(headline)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${th('Marca')}${th('Respostas', 'center')}${th('Posição média', 'center')}${head}</tr>${rows}</table>
    ${small('Posição no texto não é ranking de preferência do modelo: é a ordem em que os nomes aparecem na resposta, medida entre as marcas comparadas, só nas respostas em que a marca é citada pelo nome ou pelo domínio no texto. Em listas, a ordem costuma refletir como o modelo organiza a resposta, não uma recomendação.')}
  </div>`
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
          if (!c.of) return td(`<span style="color:${pal.mute}">n/d</span>`, 'center')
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

const SENT_COLOR = { positive: C.teal, negative: C.red, neutral: C.mute } as const

const chip = (label: string, n: number, color: string) =>
  `<span style="display:inline-block;border:1px solid ${color};color:${C.txt};border-radius:12px;padding:2px 9px;margin:0 6px 6px 0;font-size:12px;">${esc(label)} <span style="color:${color};font-size:11px;">${n}</span></span>`

/** Resumo de sentimento e temas de uma marca. Sem o campo no relatorio (job antigo/etapa falhou) nao renderiza nada. */
export function sentimentBlock(s: BrandSentiment | undefined): string {
  if (!s) return ''
  if (!s.sufficient) {
    return `<div style="margin:8px 0 0;font-size:12px;color:${C.mute};">Menções insuficientes para classificar${s.found ? ` (${s.found} ${s.found === 1 ? 'trecho' : 'trechos'} nas respostas, o mínimo é 3)` : ' (a marca não foi citada pelo nome nas respostas)'}.</div>`
  }
  const pos = s.positivePct ?? 0, neu = s.neutralPct ?? 0, neg = s.negativePct ?? 0
  const seg = (pct: number, color: string) => (pct ? `<div style="background:${color};width:${pct}%;height:8px;float:left;"></div>` : '')
  const group = (kind: 'positive' | 'negative' | 'neutral', title: string) => {
    const ts = s.themes.filter((t) => t.sentiment === kind)
    return ts.length ? `<div style="margin:6px 0 0;"><span style="font-size:11px;color:${SENT_COLOR[kind]};text-transform:uppercase;">${title}</span><div style="margin-top:3px;">${ts.map((t) => chip(t.label, t.mentions, SENT_COLOR[kind])).join('')}</div></div>` : ''
  }
  return `<div style="margin:8px 0 2px;">
    <div style="font-size:13px;color:${C.txt};">${s.analyzed} menções analisadas: <b style="color:${C.teal};">${pos}% positivas</b>, <b>${neu}% neutras</b>, <b style="color:${neg ? C.red : C.txt};">${neg}% negativas</b></div>
    <div style="background:${C.line};border-radius:4px;overflow:hidden;height:8px;margin:5px 0 4px;">${seg(pos, C.teal)}${seg(neu, C.mute)}${seg(neg, C.red)}<div style="clear:both;"></div></div>
    ${group('positive', 'Temas positivos')}${group('negative', 'Temas negativos')}${group('neutral', 'Temas neutros')}
  </div>`
}

function brandViewSection(data: ReportData): string {
  const bv = data.brandView
  if (!bv?.length) return ''
  const cards = bv
    .map((b) => {
      const mine = b.key === 'client'
      const lines = b.engines
        .map((e) => {
          const badge = e.knows
            ? `<span style="color:${C.teal};font-size:11px;font-weight:bold;">conhece a marca</span>`
            : `<span style="color:${C.red};font-size:11px;font-weight:bold;">não conhece ou resposta genérica</span>`
          return `<div style="margin:8px 0 0;"><div style="font-size:12px;color:${pal.pure};"><b>${esc(e.engine)}</b> &middot; ${badge}</div>
            ${e.summary ? `<div style="font-size:13px;color:${C.txt};line-height:1.5;margin-top:2px;">${esc(e.summary)}</div>` : ''}
            <div style="font-size:12px;color:${C.mute};line-height:1.5;font-style:italic;margin-top:2px;">"${esc(e.excerpt)}"</div></div>`
        })
        .join('')
      return `<div class="nb" style="border:1px solid ${C.line};border-radius:8px;padding:12px 14px;margin:0 0 10px;">
        <div style="font-size:14px;font-weight:bold;color:${mine ? C.red : pal.pure};">${esc(b.label)}${mine ? ' (você)' : ''} <span style="color:${C.mute};font-size:11px;font-weight:normal;">${esc(b.host)}</span></div>${sentimentBlock(data.sentiment?.find((x) => x.key === b.key))}${lines}</div>`
    })
    .join('')
  return `${h2('O que as IAs dizem sobre as marcas')}
    ${small('Perguntas diretas feitas a cada motor, citando a marca (por exemplo: "A marca faz um bom trabalho de ...?"). Por citarem a marca na pergunta, não entram no share of voice. Quando a IA não conhece a empresa ou responde de forma genérica, isso é um achado: a marca ainda não existe como referência para aquele motor.')}
    ${data.sentiment?.length ? small('<b>Sentimento e temas:</b> classificados por IA sobre os trechos das respostas coletadas nesta rodada, a partir só do que o texto diz (os temas listados têm ao menos 2 trechos de apoio; o número ao lado é a quantidade de trechos). A amostra é pequena e variável: leia como retrato do momento, não como pesquisa de reputação.') : ''}
    ${cards}`
}

const mark = (v: boolean | null) =>
  v === true ? `<b style="color:${C.teal}">Sim</b>` : v === false ? `<b style="color:${C.red}">Não</b>` : `<span style="color:${C.mute};font-size:11px;">n/d</span>`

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

const PRIO: Record<ActionItem['priority'], string> = colorMap({ alta: 'vivid', media: 'gold', baixa: 'mute' })

function plan(items: ActionItem[], empty: string): string {
  if (!items.length) return p(empty)
  return items
    .map(
      (a, i) => `<div class="nb" style="border:1px solid ${C.line};border-left:4px solid ${PRIO[a.priority]};border-radius:8px;padding:12px 14px;margin:0 0 10px;">
        <div style="font-size:11px;color:${PRIO[a.priority]};text-transform:uppercase;font-weight:bold;">${i + 1}. Prioridade ${a.priority === 'media' ? 'média' : a.priority}</div>
        <div style="font-size:14px;color:${pal.pure};font-weight:bold;margin:2px 0 4px;">${esc(a.title)}</div>
        <div style="font-size:13px;color:${C.txt};line-height:1.5;">${esc(a.why)}</div>
        <div style="font-size:13px;color:${C.txt};line-height:1.5;margin-top:4px;"><b>Como:</b> ${esc(a.how)}</div>
      </div>`,
    )
    .join('')
}

export interface RenderOpts {
  /** 'email' = com saudacao e link; 'page' = versao online; 'pdf' = versao para impressao/PDF (sem botoes) */
  variant: 'email' | 'page' | 'pdf'
  name?: string
  reportUrl?: string
  /** Link direto do PDF (botao "Baixar PDF" na pagina e no e-mail). */
  pdfUrl?: string
  /** CTA de proximo passo; padrao = diagnostico comercial da marca (brand.diagnosticUrl). */
  upsellUrl?: string
  /** Titulo do cabecalho; padrao = "Relatório Premium de visibilidade em IAs" (o Monitor usa o proprio). */
  heading?: string
  /** HTML ja escapado, inserido no topo do conteudo (alerta e evolucao do Monitor). */
  preface?: string
}

const printCss = () => `@page{size:A4;margin:0}
html{background:${pal.ink}}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.nb,table table table tr{break-inside:avoid;page-break-inside:avoid}
h2{break-after:avoid;page-break-after:avoid}
@media print{.noprint{display:none!important}}`

const btn = (href: string, label: string, bg: string, extra = '') =>
  `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:${pal.pure};text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:8px;${extra}">${esc(label)}</a>`

const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.txt};text-decoration:underline;">${esc(label)}</a>`

/** Linha "Redes: ..." (omitida quando a marca nao tem redes proprias). */
function socialLine(S: ReturnType<typeof getBrand>): string {
  const parts = [
    S.instagram && link(S.instagram, 'Instagram'),
    S.linkedin && link(S.linkedin, 'LinkedIn'),
    S.youtube && link(S.youtube, 'YouTube'),
  ].filter(Boolean)
  return parts.length ? `\n        Redes: ${parts.join(' · ')}` : ''
}

/** Proximo passo + bloco de contato no fim do relatorio. */
function footerBlock(upsellUrl: string): string {
  const S = getBrand()
  return `<div class="nb" style="border:1px solid ${C.dark};border-radius:12px;padding:18px 20px;margin:24px 0 0;background:${pal.deep};">
      <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.red};font-weight:bold;margin-bottom:6px;">Próximo passo</div>
      <div style="font-size:14px;color:${C.txt};line-height:1.6;margin-bottom:12px;">Este relatório mostra onde a sua marca aparece (ou não) nas respostas das IAs. Para transformar o plano de ação em rotina comercial, conheça o diagnóstico comercial do ${S.upsellOwner}.</div>
      ${btn(upsellUrl, 'Conhecer o diagnóstico comercial', C.dark)}
    </div>
    <div class="nb" style="border-top:1px solid ${C.line};margin-top:24px;padding-top:16px;">
      <div style="font-size:13px;color:${pal.pure};font-weight:bold;">${S.name} <span style="color:${C.mute};font-weight:normal;">· ${esc(S.tagline)}</span></div>
      <div style="font-size:12px;color:${C.txt};line-height:1.8;margin-top:6px;">
        Site: ${link(S.siteUrl, S.siteLabel)}<br>
        E-mail: ${link(`mailto:${S.email}`, S.email)}<br>${socialLine(S)}
      </div>
      <div style="font-size:11px;color:${C.mute};line-height:1.5;margin-top:8px;">${esc(S.address)}<br>${S.legalName === S.name ? '' : `${esc(S.legalName)} · `}CNPJ ${esc(S.cnpj)}</div>${S.partnership ? `
      <div style="font-size:11px;color:${C.mute};line-height:1.5;margin-top:8px;">${esc(S.partnership)}</div>` : ''}
    </div>`
}

export function renderReport(data: ReportData, o: RenderOpts): string {
  const date = new Date(data.generatedAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const highlights = data.highlights.length
    ? data.highlights
        .map(
          (h) => `<div class="nb" style="border:1px solid ${C.line};border-radius:8px;padding:12px 14px;margin:0 0 10px;">
          <div style="font-size:13px;color:${pal.pure};font-weight:bold;">${esc(h.question)}</div>
          <div style="font-size:12px;color:${C.mute};margin:2px 0 6px;">${esc(h.engine)}: aparecem ${esc(h.appeared.join(', '))}; a ${esc(data.company)} não aparece.</div>
          <div style="font-size:13px;color:${C.txt};line-height:1.5;font-style:italic;">"${esc(h.excerpt)}"</div>
        </div>`,
        )
        .join('')
    : p('Nenhuma pergunta em que concorrentes aparecem e você não.')

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Relatório Premium AEO e GEO: ${esc(data.host)}</title>${o.variant === 'email' ? '' : `<style>${printCss()}</style>`}</head>
<body style="margin:0;padding:0;background:${C.bg};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:24px 0;"><tr><td align="center">
<table role="presentation" width="680" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:12px;overflow:hidden;font-family:Arial,sans-serif;max-width:100%;">
  <tr><td style="background:${C.dark};padding:20px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="color:${C.txt};font-size:15px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;">${logoImgHtml(siteBase()) || getBrand().name}</td>
      <td align="right" style="font-size:12px;"><a href="${getBrand().siteUrl}" style="color:${pal.soft};text-decoration:none;">${getBrand().siteLabel}</a></td>
    </tr></table>
    <h1 style="color:${pal.pure};font-size:21px;margin:6px 0 0;">${esc(o.heading ?? 'Relatório Premium de visibilidade em IAs')}</h1>
    <div style="color:${pal.soft};font-size:12px;margin-top:4px;">${esc(data.company)} · ${esc(data.host)} · ${esc(date)}</div>
  </td></tr>
  <tr><td style="padding:28px;">
    ${o.preface ?? ''}
    ${o.variant === 'email' && !o.preface ? p(`Olá, ${o.name ?? ''}! Seu relatório está pronto. Abaixo o essencial; a versão online completa fica sempre disponível${o.reportUrl ? ` em ${o.reportUrl}` : ''}.`) : ''}
    ${o.variant === 'email' && o.reportUrl ? `<p style="margin:0 0 18px;">${btn(o.reportUrl, 'Abrir relatório online', C.dark)}${o.pdfUrl ? ' ' + btn(o.pdfUrl, 'Baixar PDF', C.line, 'border:1px solid ' + C.mute + ';') : ''}</p>` : ''}
    ${o.variant === 'page' && o.pdfUrl ? `<p class="noprint" style="margin:0 0 18px;">${btn(o.pdfUrl, 'Baixar PDF', C.dark)} <span style="font-size:12px;color:${C.mute};margin-left:8px;">ou use Ctrl+P para imprimir</span></p>` : ''}

    <div style="background:${pal.wine};border:1px solid ${C.dark};border-left:4px solid ${C.red};border-radius:12px;padding:18px 20px;margin:0 0 8px;">
      <div style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${C.red};font-weight:bold;margin-bottom:6px;">Resumo para o decisor</div>
      ${data.summary.map((t) => p(t)).join('')}
    </div>

    ${h2('Placar: quem as IAs citam quando o comprador pergunta')}
    ${small(`Perguntas reais de comprador feitas aos motores de IA. <b>Presença</b> = % das respostas que citam a marca. <b>Share of voice</b> = fatia da marca no total de citações entre as ${data.brands.length} marcas. Motores: ${engineLine(data)}.${data.questionsFixed ? ' As perguntas foram definidas previamente para a medição recorrente (não geradas pela IA nesta rodada), o que permite comparar rodadas.' : ''}`)}
    ${scoreboard(data)}
    <div style="height:14px;"></div>
    ${perEngineTable(data)}
    ${positionSection(data)}
    ${data.failedAnswers ? small(`${data.failedAnswers} de ${data.totalAnswers} consultas falharam e ficaram fora do cálculo.`) : ''}

    ${h2('Onde o concorrente aparece e você não')}
    ${highlights}

    ${h2('Pergunta por pergunta')}
    ${small('Cada célula mostra em quantos motores a marca foi citada naquela pergunta.')}
    ${matrixTable(data)}

    ${brandViewSection(data)}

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
    ${footerBlock(o.upsellUrl ?? getBrand().diagnosticUrl)}
  </td></tr>
</table></td></tr></table></body></html>`
}

export function renderReportText(data: ReportData, name: string, url: string, pdfUrl?: string): string {
  const me = data.overall.find((r) => r.key === 'client')
  return [
    `Olá, ${name}! Seu Relatório Premium AEO e GEO está pronto.`,
    `Versão online completa: ${url}`,
    ...(pdfUrl ? [`PDF: ${pdfUrl}`] : []),
    '',
    'RESUMO PARA O DECISOR',
    ...data.summary,
    '',
    'PLACAR (presença nas respostas / share of voice)',
    ...data.overall.map((r) => `- ${r.label}${r === me ? ' (você)' : ''}: ${r.presencePct}% / ${r.sharePct}%`),
    '',
    `Motores: ${data.engines.map((e) => `${e.label} (${e.search ? 'com busca' : 'de memória'})`).join(', ')}`,
    `Diagnóstico comercial completo: ${getBrand().diagnosticUrl}`,
    '',
    `${getBrand().name} · ${getBrand().siteUrl}`,
    `E-mail: ${getBrand().email}`,
    ...(getBrand().instagram ? [`Instagram: ${getBrand().instagram}`] : []),
    ...(getBrand().linkedin ? [`LinkedIn: ${getBrand().linkedin}`] : []),
    ...(getBrand().partnership ? [getBrand().partnership!] : []),
    ...(getBrand().legalName === getBrand().name ? [] : [`${getBrand().legalName} · CNPJ ${getBrand().cnpj}`]),
  ].join('\n')
}
