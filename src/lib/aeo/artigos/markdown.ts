/**
 * Markdown minimo dos artigos (sem dependencia externa). Suporta so o que os textos usam:
 * ## e ### , paragrafos, listas (- e 1.), tabela, **negrito**, *italico*, `codigo`, [texto](url).
 * Nada de HTML cru: o renderer monta elementos React, entao o texto nunca vira marcacao.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'strong'; c: Inline[] }
  | { t: 'em'; c: Inline[] }
  | { t: 'code'; v: string }
  | { t: 'link'; href: string; c: Inline[] }

export type Block =
  | { t: 'h2'; id: string; c: Inline[]; text: string }
  | { t: 'h3'; id: string; c: Inline[]; text: string }
  | { t: 'p'; c: Inline[] }
  | { t: 'ul'; items: Inline[][] }
  | { t: 'ol'; items: Inline[][] }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = []
  let i = 0
  let buf = ''
  const flush = () => { if (buf) { out.push({ t: 'text', v: buf }); buf = '' } }
  while (i < src.length) {
    const ch = src[i]!
    if (ch === '*' && src[i + 1] === '*') {
      const end = src.indexOf('**', i + 2)
      if (end > i + 2) { flush(); out.push({ t: 'strong', c: parseInline(src.slice(i + 2, end)) }); i = end + 2; continue }
    }
    if (ch === '*') {
      const end = src.indexOf('*', i + 1)
      if (end > i + 1) { flush(); out.push({ t: 'em', c: parseInline(src.slice(i + 1, end)) }); i = end + 1; continue }
    }
    if (ch === '`') {
      const end = src.indexOf('`', i + 1)
      if (end > i + 1) { flush(); out.push({ t: 'code', v: src.slice(i + 1, end) }); i = end + 1; continue }
    }
    if (ch === '[') {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(src.slice(i))
      if (m) { flush(); out.push({ t: 'link', href: m[2]!, c: parseInline(m[1]!) }); i += m[0].length; continue }
    }
    buf += ch
    i++
  }
  flush()
  return out
}

/** Texto puro de um trecho inline (JSON-LD, descricoes). */
export function plainInline(c: Inline[]): string {
  return c.map((n) => (n.t === 'text' || n.t === 'code' ? n.v : plainInline(n.c))).join('')
}

const splitRow = (line: string): string[] => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((s) => s.trim())

export function parseMarkdown(md: string): Block[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  const para: string[] = []
  const flushPara = () => {
    if (para.length) { blocks.push({ t: 'p', c: parseInline(para.join(' ')) }); para.length = 0 }
  }
  while (i < lines.length) {
    const line = lines[i]!
    if (!line.trim()) { flushPara(); i++; continue }
    const h = /^(#{2,3})\s+(.+)$/.exec(line)
    if (h) {
      flushPara()
      const text = plainInline(parseInline(h[2]!.trim()))
      blocks.push({ t: h[1]!.length === 2 ? 'h2' : 'h3', id: slugify(text), c: parseInline(h[2]!.trim()), text })
      i++
      continue
    }
    if (/^\|/.test(line) && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? '')) {
      flushPara()
      const head = splitRow(line).map(parseInline)
      i += 2
      const rows: Inline[][][] = []
      while (i < lines.length && /^\|/.test(lines[i]!)) { rows.push(splitRow(lines[i]!).map(parseInline)); i++ }
      blocks.push({ t: 'table', head, rows })
      continue
    }
    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flushPara()
      const ordered = /^\d+\./.test(line)
      const re = ordered ? /^\d+\.\s+(.*)$/ : /^[-*]\s+(.*)$/
      const items: Inline[][] = []
      while (i < lines.length && re.test(lines[i]!)) { items.push(parseInline(re.exec(lines[i]!)![1]!)); i++ }
      blocks.push({ t: ordered ? 'ol' : 'ul', items })
      continue
    }
    para.push(line.trim())
    i++
  }
  flushPara()
  return blocks
}

/** Pares pergunta/resposta da secao "Perguntas frequentes" (## com h3 por pergunta). Vazio se nao houver. */
export function extractFaq(blocks: Block[]): { q: string; a: string }[] {
  const start = blocks.findIndex((b) => b.t === 'h2' && /^perguntas frequentes$/i.test(b.text))
  if (start < 0) return []
  const out: { q: string; a: string }[] = []
  let cur: { q: string; a: string[] } | null = null
  const close = () => { if (cur && cur.a.length) out.push({ q: cur.q, a: cur.a.join(' ') }); cur = null }
  for (const b of blocks.slice(start + 1)) {
    if (b.t === 'h2') break
    if (b.t === 'h3') { close(); cur = { q: b.text, a: [] }; continue }
    if (!cur) continue
    if (b.t === 'p') cur.a.push(plainInline(b.c))
    else if (b.t === 'ul' || b.t === 'ol') cur.a.push(b.items.map(plainInline).join(' '))
  }
  close()
  return out
}

/** Links internos (caminho absoluto no dominio) de um texto Markdown, para conferir contra as rotas reais. */
export function internalLinks(md: string): string[] {
  return [...md.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]!)
}
