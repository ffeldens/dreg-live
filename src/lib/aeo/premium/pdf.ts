import 'server-only'
import { existsSync } from 'node:fs'
import { renderReport } from './report-html'
import type { ReportData } from './types'

/**
 * HTML -> PDF com Chromium headless (puppeteer-core + @sparticuz/chromium na Vercel).
 * O mesmo HTML do relatorio (renderReport variant 'pdf') vira o PDF: um layout so.
 * Local/dev: use PDF_CHROME_PATH ou um Chrome/Edge instalado (o binario do sparticuz e Linux).
 */

const LOCAL_CHROMES = [
  process.env.PDF_CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean) as string[]

async function launch() {
  const puppeteer = (await import('puppeteer-core')).default
  if (process.platform === 'linux' && (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)) {
    const chromium = (await import('@sparticuz/chromium')).default
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: await chromium.args, headless: 'shell' }),
      executablePath: await chromium.executablePath(),
      headless: 'shell',
    })
  }
  const exe = LOCAL_CHROMES.find((p) => existsSync(p))
  if (!exe) throw new Error('Chrome local nao encontrado (defina PDF_CHROME_PATH).')
  return puppeteer.launch({ executablePath: exe, headless: true })
}

export async function htmlToPdf(html: string, timeoutMs = 30_000): Promise<Buffer> {
  const browser = await launch()
  const kill = setTimeout(() => void browser.close().catch(() => {}), timeoutMs)
  try {
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: timeoutMs })
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true })
    return Buffer.from(pdf)
  } finally {
    clearTimeout(kill)
    await browser.close().catch(() => {})
  }
}

export const pdfFilename = (host: string) => `relatorio-aeo-geo-${host.replace(/[^a-z0-9.-]/gi, '')}.pdf`

/** PDF do relatorio (mesmo HTML da pagina, variante 'pdf'). */
export async function renderReportPdf(report: ReportData): Promise<Buffer> {
  return htmlToPdf(renderReport(report, { variant: 'pdf' }))
}
