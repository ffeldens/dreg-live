'use client'

/**
 * Export de slide em PNG 1920x1080 pra levar o resultado pro projetor
 * (fundo #0C0C0C, texto branco, acento #AF0002/#FA0100 - identidade Sales
 * Club, fonte grande p/ legibilidade a 3m). Renderizado num <canvas>
 * off-screen no cliente - sem dependencia nova, sem round-trip a servidor.
 */

const W = 1920
const H = 1080
const BG = '#0C0C0C'
const CARD_BG = '#121316'
const LINE = '#1F2124'
const BRAND = '#AF0002'
const BRAND_VIVID = '#FA0100'
const PAPER = '#FAFAFA'
const MUTE = '#9AA0A8'

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function bar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  maxW: number,
  h: number,
  value: number,
  color: string,
  track = LINE,
) {
  roundRect(ctx, x, y, maxW, h, h / 2)
  ctx.fillStyle = track
  ctx.fill()
  const w = Math.max(h, (Math.max(0, Math.min(10, value)) / 10) * maxW)
  roundRect(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = color
  ctx.fill()
}

function fmt1(n: number): string {
  return n.toFixed(1).replace('.', ',')
}

function drawHeader(ctx: CanvasRenderingContext2D, kicker: string, title: string) {
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = BRAND_VIVID
  ctx.font = '700 28px Arial, sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(kicker.toUpperCase(), 80, 90)

  ctx.fillStyle = PAPER
  ctx.font = '800 56px Arial, sans-serif'
  ctx.fillText(title, 80, 160)
}

function drawFooter(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = MUTE
  ctx.font = '400 24px Arial, sans-serif'
  const now = new Date()
  const date = now.toLocaleDateString('pt-BR')
  ctx.fillText(`Diagnóstico Comercial DREG · Sales Club · gerado em ${date}`, 80, H - 50)
}

const STAGE_LABELS: Record<'D' | 'R' | 'E' | 'G', string> = {
  D: 'Desenhar',
  R: 'Recrutar',
  E: 'Educar',
  G: 'Gerenciar',
}

export interface ComparisonSlideSide {
  label: string
  n: number
  overall: number
  d: number
  r: number
  e: number
  g: number
  smallSample?: boolean
}

export interface ComparisonSlideSpec {
  side: ComparisonSlideSide
  other: ComparisonSlideSide
  divergenceText: string | null
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

export function drawComparisonSlide(ctx: CanvasRenderingContext2D, spec: ComparisonSlideSpec) {
  drawHeader(ctx, 'Comparativo', 'Onde os dois grupos divergem')

  const left = 80
  const right = W - 80
  const contentW = right - left
  const colGap = 60
  const colW = (contentW - colGap) / 2

  const columns: Array<{ x: number; data: ComparisonSlideSide; accent: string }> = [
    { x: left, data: spec.side, accent: BRAND_VIVID },
    { x: left + colW + colGap, data: spec.other, accent: PAPER },
  ]

  const topY = 220
  for (const col of columns) {
    ctx.fillStyle = MUTE
    ctx.font = '600 26px Arial, sans-serif'
    ctx.fillText(truncate(ctx, col.data.label, colW), col.x, topY)

    ctx.fillStyle = col.accent
    ctx.font = '800 96px Arial, sans-serif'
    ctx.fillText(fmt1(col.data.overall), col.x, topY + 100)

    ctx.fillStyle = MUTE
    ctx.font = '400 26px Arial, sans-serif'
    ctx.fillText(`n = ${col.data.n}${col.data.smallSample ? ' · amostra pequena' : ''}`, col.x, topY + 140)
  }

  // Barras pareadas D/R/E/G
  const stages: Array<'D' | 'R' | 'E' | 'G'> = ['D', 'R', 'E', 'G']
  const barsTop = topY + 200
  const rowH = 96
  const barH = 30

  stages.forEach((stage, i) => {
    const y = barsTop + i * rowH
    ctx.fillStyle = PAPER
    ctx.font = '700 30px Arial, sans-serif'
    ctx.fillText(`${stage} · ${STAGE_LABELS[stage]}`, left, y - 12)

    const key = stage.toLowerCase() as 'd' | 'r' | 'e' | 'g'
    const barW = colW - 90

    bar(ctx, left, y, barW, barH, spec.side[key], BRAND_VIVID)
    ctx.fillStyle = PAPER
    ctx.font = '700 28px Arial, sans-serif'
    ctx.fillText(fmt1(spec.side[key]), left + barW + 14, y + barH - 5)

    const x2 = left + colW + colGap
    bar(ctx, x2, y, barW, barH, spec.other[key], PAPER)
    ctx.fillStyle = PAPER
    ctx.fillText(fmt1(spec.other[key]), x2 + barW + 14, y + barH - 5)
  })

  // Divergencia
  if (spec.divergenceText) {
    const boxY = barsTop + stages.length * rowH + 20
    roundRect(ctx, left, boxY, contentW, 100, 16)
    ctx.fillStyle = 'rgba(175,0,2,0.15)'
    ctx.fill()
    ctx.strokeStyle = BRAND
    ctx.lineWidth = 2
    roundRect(ctx, left, boxY, contentW, 100, 16)
    ctx.stroke()

    ctx.fillStyle = BRAND_VIVID
    ctx.font = '700 32px Arial, sans-serif'
    ctx.fillText(spec.divergenceText, left + 30, boxY + 62)
  }

  drawFooter(ctx)
}

export interface BenchmarkSlideCut {
  key: string
  n: number
  overall: number
}

export interface BenchmarkSlideSpec {
  n: number
  sessionCount: number
  overall: number
  d: number
  r: number
  e: number
  g: number
  cuts: BenchmarkSlideCut[]
  cutsLabel: string
}

export function drawBenchmarkSlide(ctx: CanvasRenderingContext2D, spec: BenchmarkSlideSpec) {
  drawHeader(ctx, 'Benchmark acumulado', 'Sales Club · Diagnóstico Comercial DREG')

  const left = 80
  const right = W - 80

  ctx.fillStyle = MUTE
  ctx.font = '400 28px Arial, sans-serif'
  ctx.fillText(`${spec.sessionCount} sessões · n = ${spec.n} respondentes`, left, 220)

  ctx.fillStyle = BRAND_VIVID
  ctx.font = '800 140px Arial, sans-serif'
  ctx.fillText(fmt1(spec.overall), left, 380)
  ctx.font = '400 40px Arial, sans-serif'
  ctx.fillStyle = MUTE
  ctx.fillText('/10 nota geral', left + 280, 380)

  const stages: Array<['D' | 'R' | 'E' | 'G', number]> = [
    ['D', spec.d],
    ['R', spec.r],
    ['E', spec.e],
    ['G', spec.g],
  ]
  const stageColW = (right - left) / 4
  stages.forEach(([stage, value], i) => {
    const x = left + i * stageColW
    ctx.fillStyle = PAPER
    ctx.font = '700 32px Arial, sans-serif'
    ctx.fillText(`${stage} · ${STAGE_LABELS[stage]}`, x, 460)
    ctx.fillStyle = BRAND_VIVID
    ctx.font = '800 56px Arial, sans-serif'
    ctx.fillText(fmt1(value), x, 520)
  })

  // Cortes (audience_type ou city)
  ctx.fillStyle = PAPER
  ctx.font = '700 34px Arial, sans-serif'
  ctx.fillText(spec.cutsLabel, left, 610)

  const cuts = spec.cuts.slice(0, 6)
  const rowH = 62
  const labelW = 320
  const valueW = 100 // espaco reservado pro numero apos a barra, senao corta na borda
  const barX = left + labelW
  const barW = right - barX - valueW
  cuts.forEach((cut, i) => {
    const y = 650 + i * rowH
    ctx.fillStyle = PAPER
    ctx.font = '500 28px Arial, sans-serif'
    ctx.fillText(truncate(ctx, `${cut.key} (n=${cut.n})`, labelW - 20), left, y + 24)

    bar(ctx, barX, y, barW, 28, cut.overall, BRAND_VIVID)
    ctx.fillStyle = PAPER
    ctx.font = '700 26px Arial, sans-serif'
    ctx.fillText(fmt1(cut.overall), barX + barW + 14, y + 22)
  })

  drawFooter(ctx)
}

function canvasToDownload(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}

export function exportComparisonPng(spec: ComparisonSlideSpec, filename: string) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  drawComparisonSlide(ctx, spec)
  canvasToDownload(canvas, filename)
}

export function exportBenchmarkPng(spec: BenchmarkSlideSpec, filename: string) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  drawBenchmarkSlide(ctx, spec)
  canvasToDownload(canvas, filename)
}
