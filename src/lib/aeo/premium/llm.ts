import 'server-only'
import { flag, num } from './config'
import type { EngineId, EngineMeta, EngineTier } from './types'

/**
 * Adaptadores dos motores de IA. Cada motor so e habilitado se a respectiva
 * env key existir. Tudo via fetch (sem SDKs). Com AEO_MOCK_LLM=1 todos os
 * motores respondem com texto sintetico (teste local, custo zero).
 */

export interface LlmOut {
  text: string
  citations: string[]
  inTok: number
  outTok: number
  /** custo fixo por requisicao (busca web), em USD */
  extraUsd: number
  model: string
}

export interface CallOpts {
  system?: string
  user: string
  maxTokens: number
  signal: AbortSignal
}

const mock = () => process.env.AEO_MOCK_LLM === '1'

// Estimativa de preco (USD por 1M de tokens). Tabela aproximada: confira nas
// paginas de preco dos provedores e ajuste o que divergir.
const PRICES: Array<{ re: RegExp; inp: number; out: number }> = [
  { re: /opus/i, inp: 15, out: 75 },
  { re: /haiku/i, inp: 0.1, out: 0.5 }, // Haiku 5.5, ate 100K tokens de prompt
  { re: /claude/i, inp: 3, out: 15 },
  { re: /gpt-4\.1-mini|gpt-.*mini/i, inp: 0.4, out: 1.6 },
  { re: /^gpt-4\.1$/i, inp: 2, out: 8 },
  { re: /gpt/i, inp: 2.5, out: 10 },
  { re: /sonar-pro/i, inp: 3, out: 15 },
  { re: /sonar/i, inp: 1, out: 1 },
  { re: /gemini.*flash/i, inp: 0.3, out: 2.5 },
  { re: /gemini/i, inp: 1.25, out: 10 },
]

export function tokenCostUsd(model: string, inTok: number, outTok: number): number {
  const p = PRICES.find((x) => x.re.test(model)) ?? { inp: 3, out: 15 }
  return (inTok / 1e6) * p.inp + (outTok / 1e6) * p.out
}

// Custos por requisicao de busca web (estimados, USD).
const OPENAI_SEARCH_USD = 0.03
const ANTHROPIC_SEARCH_USD = 0.01
const PERPLEXITY_REQUEST_USD = 0.005
// Gemini grounding: ha cota gratis mensal, mas ela e compartilhada e nao observavel aqui; acima dela
// custa ~US$ 0,035/consulta. Conservador: conta sempre (AEO_GEMINI_SEARCH_USD=0 para ignorar a cota).
const geminiSearchUsd = () => num(process.env.AEO_GEMINI_SEARCH_USD, 0.035)

// ----------------------------------------------------------------- http

async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal) {
  let lastErr: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal,
      })
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
        await new Promise((r) => setTimeout(r, 1200))
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
      return (await res.json()) as Record<string, any>
    } catch (err) {
      if (signal.aborted) throw err
      lastErr = err
      if (err instanceof Error && /^HTTP 4/.test(err.message)) throw err
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('falha de rede')
}

const uniq = (a: string[]) => [...new Set(a.filter(Boolean))]

// Chave colada na Vercel pode vir com espaco/quebra de linha no fim.
const envKey = (name: string) => (process.env[name] || '').trim()

// ------------------------------------------------------------ adaptadores

async function callAnthropic(model: string, o: CallOpts, search: boolean): Promise<LlmOut> {
  const data = await postJson(
    'https://api.anthropic.com/v1/messages',
    { 'x-api-key': envKey('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
    {
      model,
      max_tokens: o.maxTokens,
      // Haiku 5.5 pensa por padrao e o raciocinio consome o max_tokens sem
      // produzir texto visivel; desligar o thinking garante resposta util.
      // (So o Haiku aceita disabled; no Sonnet 5.5 seria 400.)
      ...(model.includes('haiku') ? { thinking: { type: 'disabled' } } : {}),
      output_config: { effort: 'low' },
      ...(o.system ? { system: o.system } : {}),
      messages: [{ role: 'user', content: o.user }],
      ...(search ? { tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 2 }] } : {}),
    },
    o.signal,
  )
  const blocks: any[] = data.content ?? []
  const text = blocks.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('')
  const cites: string[] = []
  for (const b of blocks) {
    for (const c of b.citations ?? []) if (c?.url) cites.push(c.url)
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
      for (const r of b.content) if (r?.url) cites.push(r.url)
    }
  }
  const searches = Number(data.usage?.server_tool_use?.web_search_requests ?? (search ? 1 : 0))
  return {
    text,
    citations: uniq(cites),
    inTok: Number(data.usage?.input_tokens ?? 0),
    outTok: Number(data.usage?.output_tokens ?? 0),
    extraUsd: searches * ANTHROPIC_SEARCH_USD,
    model,
  }
}

async function callOpenAI(model: string, o: CallOpts, search: boolean): Promise<LlmOut> {
  const headers = { Authorization: `Bearer ${envKey('OPENAI_API_KEY')}` }
  if (search) {
    // Responses API com a ferramenta de busca web.
    const data = await postJson(
      'https://api.openai.com/v1/responses',
      headers,
      {
        model,
        instructions: o.system,
        input: o.user,
        max_output_tokens: Math.max(o.maxTokens, 400),
        tools: [{ type: 'web_search_preview' }],
      },
      o.signal,
    )
    let text = ''
    const cites: string[] = []
    for (const item of data.output ?? []) {
      if (item.type !== 'message') continue
      for (const c of item.content ?? []) {
        if (c.type === 'output_text') {
          text += c.text ?? ''
          for (const a of c.annotations ?? []) if (a?.url) cites.push(a.url)
        }
      }
    }
    return {
      text,
      citations: uniq(cites),
      inTok: Number(data.usage?.input_tokens ?? 0),
      outTok: Number(data.usage?.output_tokens ?? 0),
      extraUsd: OPENAI_SEARCH_USD,
      model,
    }
  }
  const data = await postJson(
    'https://api.openai.com/v1/chat/completions',
    headers,
    {
      model,
      max_completion_tokens: o.maxTokens,
      messages: [...(o.system ? [{ role: 'system', content: o.system }] : []), { role: 'user', content: o.user }],
    },
    o.signal,
  )
  return {
    text: data.choices?.[0]?.message?.content ?? '',
    citations: [],
    inTok: Number(data.usage?.prompt_tokens ?? 0),
    outTok: Number(data.usage?.completion_tokens ?? 0),
    extraUsd: 0,
    model,
  }
}

async function callPerplexity(model: string, o: CallOpts): Promise<LlmOut> {
  const data = await postJson(
    'https://api.perplexity.ai/chat/completions',
    { Authorization: `Bearer ${envKey('PERPLEXITY_API_KEY')}` },
    {
      model,
      max_tokens: o.maxTokens,
      messages: [...(o.system ? [{ role: 'system', content: o.system }] : []), { role: 'user', content: o.user }],
    },
    o.signal,
  )
  const cites: string[] = [...(data.citations ?? [])]
  for (const r of data.search_results ?? []) if (r?.url) cites.push(r.url)
  return {
    text: data.choices?.[0]?.message?.content ?? '',
    citations: uniq(cites),
    inTok: Number(data.usage?.prompt_tokens ?? 0),
    outTok: Number(data.usage?.completion_tokens ?? 0),
    extraUsd: PERPLEXITY_REQUEST_USD,
    model,
  }
}

async function callGemini(model: string, o: CallOpts, search: boolean): Promise<LlmOut> {
  const data = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    { 'x-goog-api-key': envKey('GEMINI_API_KEY') },
    {
      ...(o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {}),
      contents: [{ role: 'user', parts: [{ text: o.user }] }],
      generationConfig: { maxOutputTokens: o.maxTokens },
      ...(search ? { tools: [{ google_search: {} }] } : {}),
    },
    o.signal,
  )
  const cand = data.candidates?.[0]
  const text = (cand?.content?.parts ?? []).map((p: any) => p.text ?? '').join('')
  // Os links do grounding sao redirecionadores; o titulo traz o dominio de origem.
  const cites: string[] = []
  for (const c of cand?.groundingMetadata?.groundingChunks ?? []) {
    const title: string = c?.web?.title ?? ''
    if (/^[\w.-]+\.[a-z]{2,}$/i.test(title)) cites.push(`https://${title}/`)
    else if (c?.web?.uri) cites.push(c.web.uri)
  }
  return {
    text,
    citations: uniq(cites),
    inTok: Number(data.usageMetadata?.promptTokenCount ?? 0),
    outTok: Number(data.usageMetadata?.candidatesTokenCount ?? 0) + Number(data.usageMetadata?.thoughtsTokenCount ?? 0),
    extraUsd: search ? geminiSearchUsd() : 0,
    model,
  }
}

// ---------------------------------------------------------------- motores

/** Normaliza o tier vindo de fora (job antigo, JSON do admin): qualquer valor que nao seja 'robust' e economic. */
export const asTier = (t: unknown): EngineTier => (t === 'robust' ? 'robust' : 'economic')

/**
 * Tier dos jobs PAGOS criados sem tier explicito (pedido premium e Monitor). Env AEO_DEFAULT_ENGINE_TIER;
 * ausente ou invalida = 'economic'. O teaser gratuito nao passa por aqui, e o admin com engineTier explicito sempre vence.
 */
export const defaultEngineTier = (): EngineTier => asTier(process.env.AEO_DEFAULT_ENGINE_TIER?.trim().toLowerCase())

/**
 * Modelos do tier robusto, todos configuraveis por env (os defaults sao a familia de topo de cada provedor;
 * confira com GET /api/aeo-premium/admin?health=1&tier=robust, que testa cada ID com a key real).
 */
export const ROBUST_MODELS = {
  chatgpt: () => process.env.AEO_OPENAI_MODEL_ROBUST || 'gpt-4.1',
  perplexity: () => process.env.AEO_PERPLEXITY_MODEL_ROBUST || 'sonar-pro',
  claude: () => process.env.AEO_ANTHROPIC_MODEL_ROBUST || 'claude-sonnet-5-5',
  gemini: () => process.env.AEO_GEMINI_MODEL_ROBUST || 'gemini-pro-latest',
}

/**
 * Motores habilitados (key presente) e a configuracao de busca web de cada um.
 * Sem argumento (ou 'economic') o resultado e exatamente o historico.
 */
export function enabledEngines(tier: EngineTier = 'economic'): EngineMeta[] {
  const m = mock()
  const robust = tier === 'robust'
  const out: EngineMeta[] = []
  if (m || process.env.OPENAI_API_KEY) {
    out.push({
      id: 'chatgpt',
      label: 'ChatGPT',
      model: robust ? ROBUST_MODELS.chatgpt() : process.env.AEO_OPENAI_MODEL || 'gpt-4.1-mini',
      // Robusto: Responses API com web_search_preview (como o ChatGPT de consumo), salvo AEO_SEARCH_OPENAI_ROBUST=0.
      search: robust ? flag('AEO_SEARCH_OPENAI_ROBUST', true) : flag('AEO_SEARCH_OPENAI', false),
    })
  }
  if (m || process.env.PERPLEXITY_API_KEY) {
    out.push({ id: 'perplexity', label: 'Perplexity', model: robust ? ROBUST_MODELS.perplexity() : process.env.AEO_PERPLEXITY_MODEL || 'sonar', search: true })
  }
  if (m || process.env.ANTHROPIC_API_KEY) {
    out.push({
      id: 'claude',
      label: 'Claude',
      model: robust ? ROBUST_MODELS.claude() : process.env.AEO_ANTHROPIC_MODEL || 'claude-haiku-5-5',
      search: flag('AEO_SEARCH_ANTHROPIC', false),
    })
  }
  if (m || process.env.GEMINI_API_KEY) {
    out.push({
      id: 'gemini',
      label: 'Gemini',
      model: robust ? ROBUST_MODELS.gemini() : process.env.AEO_GEMINI_MODEL || 'gemini-3.5-flash-lite',
      search: flag('AEO_SEARCH_GEMINI', true),
    })
  }
  return out
}

export const ENGINE_SYSTEM =
  'Você é um assistente de IA. Responda em português do Brasil, de forma objetiva (até cerca de 250 palavras). Quando fizer sentido, cite empresas, marcas e fornecedores específicos.'

export const ENGINE_MAX_TOKENS = 900

export interface AskCtx {
  /** so usado pelo modo mock */
  brandLabels: string[]
}

export async function askEngine(
  meta: EngineMeta,
  question: string,
  ctx: AskCtx,
  signal: AbortSignal,
  /** sobrescritas opcionais (ex.: teaser do relatorio free usa resposta curta) */
  over?: { system?: string; maxTokens?: number },
): Promise<LlmOut> {
  if (mock()) return mockAnswer(meta, question, ctx)
  const o: CallOpts = { system: over?.system ?? ENGINE_SYSTEM, user: question, maxTokens: over?.maxTokens ?? ENGINE_MAX_TOKENS, signal }
  switch (meta.id) {
    case 'chatgpt': return callOpenAI(meta.model, o, meta.search)
    case 'perplexity': return callPerplexity(meta.model, o)
    case 'claude': return callAnthropic(meta.model, o, meta.search)
    case 'gemini': return callGemini(meta.model, o, meta.search)
  }
}

/**
 * LLM das etapas internas (extracao, perguntas, plano). Padrao: Claude Haiku
 * (AEO_INTERNAL_MODEL para trocar, ex. claude-sonnet-5-5). Sem key da
 * Anthropic, cai para OpenAI ou Gemini.
 */
export async function internalLlm(task: 'extract' | 'questions' | 'plan' | 'brands' | 'sentiment', o: CallOpts): Promise<LlmOut> {
  if (mock()) return mockInternal(task)
  const candidates: Array<() => Promise<LlmOut>> = []
  if (envKey('ANTHROPIC_API_KEY')) {
    candidates.push(() => callAnthropic(process.env.AEO_INTERNAL_MODEL || 'claude-haiku-5-5', o, false))
  }
  if (envKey('OPENAI_API_KEY')) candidates.push(() => callOpenAI(process.env.AEO_OPENAI_MODEL || 'gpt-4.1-mini', o, false))
  if (envKey('GEMINI_API_KEY')) candidates.push(() => callGemini(process.env.AEO_GEMINI_MODEL || 'gemini-3.5-flash-lite', o, false))
  if (candidates.length === 0) {
    throw new Error('Nenhum LLM configurado para as etapas internas (defina ANTHROPIC_API_KEY, OPENAI_API_KEY ou GEMINI_API_KEY).')
  }
  // Fallback em cadeia: uma chave invalida ou provedor fora do ar nao derruba
  // o job enquanto houver outro provedor com chave configurada.
  let lastErr: unknown
  for (const call of candidates) {
    try {
      return await call()
    } catch (err) {
      lastErr = err
      console.error(`[aeo-premium] etapa interna "${task}": provedor falhou, tentando o proximo.`, err)
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Todos os provedores internos falharam.')
}

/**
 * Custo estimado de uma consulta que estourou o tempo/foi abortada: o provedor pode ter cobrado mesmo
 * sem a resposta chegar. Pior caso: saida cheia (maxTokens) + taxa de busca web do motor.
 */
export function abortedCostEstimate(meta: EngineMeta, question: string): LlmOut {
  const search = meta.id === 'perplexity' ? PERPLEXITY_REQUEST_USD
    : meta.id === 'chatgpt' ? (meta.search ? OPENAI_SEARCH_USD : 0)
    : meta.id === 'claude' ? (meta.search ? ANTHROPIC_SEARCH_USD : 0)
    : meta.search ? geminiSearchUsd() : 0
  return { text: '', citations: [], inTok: Math.ceil((ENGINE_SYSTEM.length + question.length) / 3.5), outTok: ENGINE_MAX_TOKENS, extraUsd: search, model: meta.model }
}

export const isTimeoutError = (reason: unknown): boolean => {
  const e = reason as { name?: string; message?: string } | null
  return e?.name === 'TimeoutError' || e?.name === 'AbortError' || /aborted|timeout|timed out/i.test(e?.message ?? '')
}

export function hasAnyLlm(): boolean {
  return mock() || !!(process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY)
}

/** Extrai o primeiro objeto/array JSON de uma resposta de LLM. */
export function parseJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '')
  const start = cleaned.search(/[{[]/)
  if (start < 0) throw new Error('resposta sem JSON')
  const open = cleaned[start]!
  const close = open === '{' ? '}' : ']'
  const end = cleaned.lastIndexOf(close)
  if (end <= start) throw new Error('JSON incompleto')
  return JSON.parse(cleaned.slice(start, end + 1))
}

// ------------------------------------------------------------------- mock

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function mockAnswer(meta: EngineMeta, question: string, ctx: AskCtx): LlmOut {
  const h = hash(meta.id + question)
  const picks = ctx.brandLabels.filter((_, i) => (h >> i) % 3 !== 0)
  const list = picks.length ? picks : ctx.brandLabels.slice(1, 2)
  const text = `Para "${question.slice(0, 60)}", as opções mais citadas no mercado brasileiro são: ${list.join(', ')}. Avalie preço, prazo e cases antes de decidir.`
  const citations = meta.search ? list.map((l) => `https://www.${l.toLowerCase().replace(/[^a-z0-9]/g, '')}.com.br/`) : []
  return { text, citations, inTok: 180, outTok: 120, extraUsd: meta.id === 'perplexity' ? PERPLEXITY_REQUEST_USD : 0, model: meta.model }
}

function mockInternal(task: 'extract' | 'questions' | 'plan' | 'brands' | 'sentiment'): LlmOut {
  const base = { citations: [], inTok: 900, outTok: 500, extraUsd: 0, model: 'mock' }
  if (task === 'sentiment') return { ...base, text: '{"brands":[]}' }
  if (task === 'brands') return { ...base, text: '{"summaries":[{"brand":"client","engine":"chatgpt","summary":"Resumo de teste: a IA descreve a marca de forma positiva."}]}' }
  if (task === 'extract') {
    return {
      ...base,
      text: JSON.stringify({
        value_prop: 'Consultoria que ajuda empresas a organizar a máquina de vendas.',
        audience: 'Diretores comerciais e CEOs de empresas B2B de médio porte.',
        category: 'consultoria de gestão comercial',
        brands: {},
      }),
    }
  }
  if (task === 'questions') {
    const stages = ['descoberta', 'consideracao', 'comparacao', 'decisao']
    return {
      ...base,
      text: JSON.stringify({
        questions: Array.from({ length: 22 }, (_, i) => ({
          text: `Pergunta de comprador número ${i + 1} sobre consultoria de gestão comercial B2B?`,
          stage: stages[i % 4],
        })),
      }),
    }
  }
  return {
    ...base,
    text: JSON.stringify({
      content: [
        { title: 'Página de comparação de fornecedores', why: 'Concorrentes aparecem nas perguntas de comparação.', how: 'Publique um guia neutro de critérios de escolha, com tabela e FAQ.' },
        { title: 'FAQ de decisão de compra', why: 'As IAs citam quem responde as dúvidas finais.', how: 'Responda preço, prazo e risco em respostas curtas com marcação FAQPage.' },
      ],
    }),
  }
}

// ----------------------------------------------------------------- health

export interface EngineHealth {
  engine: EngineId
  model: string
  configured: boolean
  ok: boolean
  ms?: number
  error?: string
}

/** Chamada minima (sem busca web) a cada motor com key: confere key/modelo sem queimar um job. */
export async function healthCheck(tier: EngineTier = 'economic'): Promise<EngineHealth[]> {
  const present: Record<EngineId, boolean> = {
    chatgpt: !!envKey('OPENAI_API_KEY'),
    perplexity: !!envKey('PERPLEXITY_API_KEY'),
    claude: !!envKey('ANTHROPIC_API_KEY'),
    gemini: !!envKey('GEMINI_API_KEY'),
  }
  const models: Record<EngineId, string> = tier === 'robust'
    ? { chatgpt: ROBUST_MODELS.chatgpt(), perplexity: ROBUST_MODELS.perplexity(), claude: ROBUST_MODELS.claude(), gemini: ROBUST_MODELS.gemini() }
    : {
        chatgpt: process.env.AEO_OPENAI_MODEL || 'gpt-4.1-mini',
        perplexity: process.env.AEO_PERPLEXITY_MODEL || 'sonar',
        claude: process.env.AEO_ANTHROPIC_MODEL || 'claude-haiku-5-5',
        gemini: process.env.AEO_GEMINI_MODEL || 'gemini-3.5-flash-lite',
      }
  return Promise.all(
    (Object.keys(models) as EngineId[]).map(async (engine): Promise<EngineHealth> => {
      const model = models[engine]
      if (!present[engine]) return { engine, model, configured: false, ok: false }
      const o: CallOpts = { user: 'Responda apenas: ok', maxTokens: 16, signal: AbortSignal.timeout(15_000) }
      const t0 = Date.now()
      try {
        if (engine === 'chatgpt') await callOpenAI(model, o, false)
        else if (engine === 'perplexity') await callPerplexity(model, o)
        else if (engine === 'claude') await callAnthropic(model, o, false)
        else await callGemini(model, o, false)
        return { engine, model, configured: true, ok: true, ms: Date.now() - t0 }
      } catch (err) {
        return { engine, model, configured: true, ok: false, ms: Date.now() - t0, error: (err instanceof Error ? err.message : String(err)).slice(0, 200) }
      }
    }),
  )
}
