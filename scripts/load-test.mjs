#!/usr/bin/env node
/**
 * Teste de carga para POST /api/submit - fora do bundle do Next.js (nao e
 * importado de lugar nenhum em src/), so um script node one-off para
 * validar o app antes de subir ao palco.
 *
 * Dispara N POSTs contra uma sessao de TESTE, com burst maior nos
 * primeiros 60s (curva quadratica) e o restante espalhado ate a duracao
 * total. Usa dados TESTE- e o e-mail de teste oficial do Resend
 * (delivered@resend.dev) para nao gastar quota nem mandar e-mail de
 * verdade para ninguem - Resend aceita esse endereco e marca como
 * entregue sem SMTP real.
 *
 * Uso:
 *   ADMIN_PASSWORD=xxxx node scripts/load-test.mjs \
 *     --base-url https://diagnostico.mudacao.com.br \
 *     --count 180 --duration-ms 180000 --cleanup
 *
 * Sem --session-slug, o script cria e seleciona como ativa uma sessao
 * nova 'teste-carga-<timestamp>'. Com --cleanup, apaga essa sessao (e as
 * respostas via cascade) ao final, usando a mesma rota que o /admin usa
 * ("Limpar sessoes de teste").
 */

import { randomUUID } from 'node:crypto'

function parseArgs(argv) {
  const args = { count: 180, durationMs: 180000, cleanup: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--base-url') args.baseUrl = argv[++i]
    else if (a === '--session-slug') args.sessionSlug = argv[++i]
    else if (a === '--count') args.count = Number(argv[++i])
    else if (a === '--duration-ms') args.durationMs = Number(argv[++i])
    else if (a === '--cleanup') args.cleanup = true
    else if (a === '--admin-password') args.adminPassword = argv[++i]
  }
  return args
}

const args = parseArgs(process.argv.slice(2))
const BASE_URL = (args.baseUrl || process.env.LOAD_TEST_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')
const ADMIN_PASSWORD = args.adminPassword || process.env.ADMIN_PASSWORD
const COUNT = args.count
const DURATION_MS = args.durationMs

if (!ADMIN_PASSWORD) {
  console.error('Defina ADMIN_PASSWORD (env) ou passe --admin-password.')
  process.exit(1)
}

const QUESTION_IDS = [
  'd1_icp', 'd2_processo', 'd3_demanda',
  'r1_perfil', 'r2_reposicao',
  'e1_onboarding', 'e2_treinamento', 'e3_negociacao',
  'g1_rituais', 'g2_indicadores',
]

const OPEN_ANSWERS = [
  'Falta processo de geracao de leads.',
  'O time nao usa o CRM direito.',
  'Dependemos demais de indicacao.',
  'Onboarding e feito no improviso.',
  'Nao temos rituais de gestao fixos.',
  'A negociacao trava por causa de desconto.',
  'ICP nao esta documentado em lugar nenhum.',
  'Reposicao de vendedor demora demais.',
]

function randomAnswers() {
  const answers = {}
  for (const id of QUESTION_IDS) answers[id] = 1 + Math.floor(Math.random() * 5)
  return answers
}

function buildPayload(sessionSlug, i) {
  return {
    sessionSlug,
    clientId: randomUUID(),
    name: `TESTE-Carga-${i}`,
    email: 'delivered@resend.dev',
    whatsapp: `1199999${String(i).padStart(4, '0')}`,
    company: `TESTE-Empresa-${i}`,
    role: 'Vendedor',
    consent: true,
    answers: randomAnswers(),
    openAnswer: OPEN_ANSWERS[i % OPEN_ANSWERS.length],
  }
}

async function login() {
  const res = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: ADMIN_PASSWORD }),
  })
  if (!res.ok) throw new Error(`Login admin falhou: HTTP ${res.status}`)
  const cookie = res.headers.get('set-cookie')
  if (!cookie) throw new Error('Login admin nao devolveu cookie.')
  return cookie.split(';')[0]
}

async function createAndActivateSession(cookie, slug) {
  const createRes = await fetch(`${BASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ action: 'create', slug, title: `TESTE Carga (${new Date().toISOString()})` }),
  })
  const created = await createRes.json()
  if (!createRes.ok) throw new Error(`Criar sessao falhou: ${JSON.stringify(created)}`)

  const selectRes = await fetch(`${BASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ action: 'select', sessionId: created.session.id }),
  })
  if (!selectRes.ok) throw new Error('Selecionar sessao como ativa falhou.')

  return created.session
}

async function clearTestSessions(cookie) {
  const res = await fetch(`${BASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ action: 'clear-test' }),
  })
  return res.ok
}

/** Curva quadratica: bunching forte no inicio (~60% das requisicoes nos
 * primeiros 60s se DURATION_MS = 180000), caindo depois. */
function scheduleOffsets(count, durationMs) {
  const offsets = []
  for (let i = 0; i < count; i++) {
    const t = durationMs * Math.pow(i / Math.max(1, count - 1), 2)
    offsets.push(Math.round(t))
  }
  return offsets
}

function percentile(sortedLatencies, p) {
  if (sortedLatencies.length === 0) return 0
  const idx = Math.min(sortedLatencies.length - 1, Math.ceil((p / 100) * sortedLatencies.length) - 1)
  return sortedLatencies[Math.max(0, idx)]
}

async function fireOne(sessionSlug, i, results) {
  const payload = buildPayload(sessionSlug, i)
  const start = performance.now()
  try {
    const res = await fetch(`${BASE_URL}/api/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const latency = performance.now() - start
    const body = await res.json().catch(() => null)
    results.push({ ok: res.ok, status: res.status, latency, emailSent: body?.emailSent })
  } catch (err) {
    const latency = performance.now() - start
    results.push({ ok: false, status: 0, latency, error: String(err) })
  }
}

async function main() {
  console.log(`[load-test] BASE_URL=${BASE_URL} COUNT=${COUNT} DURATION_MS=${DURATION_MS}`)

  const cookie = await login()
  console.log('[load-test] login admin ok.')

  const sessionSlug = args.sessionSlug || `teste-carga-${Date.now()}`
  let session
  if (!args.sessionSlug) {
    session = await createAndActivateSession(cookie, sessionSlug)
    console.log(`[load-test] sessao criada e ativada: ${session.slug} (${session.id})`)
  } else {
    console.log(`[load-test] usando sessao existente: ${sessionSlug}`)
  }

  const offsets = scheduleOffsets(COUNT, DURATION_MS)
  const results = []
  const testStart = performance.now()

  const tasks = offsets.map((offset, i) => {
    return new Promise((resolve) => {
      const wait = Math.max(0, offset - (performance.now() - testStart))
      setTimeout(() => {
        fireOne(sessionSlug, i, results).finally(resolve)
      }, wait)
    })
  })

  // Log de progresso a cada 15s.
  const progressTimer = setInterval(() => {
    const elapsed = ((performance.now() - testStart) / 1000).toFixed(0)
    console.log(`[load-test] +${elapsed}s - ${results.length}/${COUNT} respostas recebidas`)
  }, 15000)

  await Promise.all(tasks)
  clearInterval(progressTimer)

  const totalMs = performance.now() - testStart
  const ok = results.filter((r) => r.ok)
  const failed = results.filter((r) => !r.ok)
  const emailOk = results.filter((r) => r.emailSent === true)
  const latencies = ok.map((r) => r.latency).sort((a, b) => a - b)

  console.log('\n=== RESULTADO DO TESTE DE CARGA ===')
  console.log(`Total de requisicoes: ${results.length} (alvo: ${COUNT})`)
  console.log(`Duracao real: ${(totalMs / 1000).toFixed(1)}s (alvo: ${(DURATION_MS / 1000).toFixed(0)}s)`)
  console.log(`Sucesso: ${ok.length} (${((ok.length / results.length) * 100).toFixed(1)}%)`)
  console.log(`Falha: ${failed.length}`)
  if (failed.length > 0) {
    const byStatus = {}
    for (const f of failed) byStatus[f.status] = (byStatus[f.status] || 0) + 1
    console.log('  por status:', JSON.stringify(byStatus))
  }
  console.log(`E-mail confirmado (delivered@resend.dev): ${emailOk.length}/${ok.length}`)
  console.log('Latencia do POST /api/submit (ms):')
  console.log(`  p50: ${percentile(latencies, 50).toFixed(0)}`)
  console.log(`  p90: ${percentile(latencies, 90).toFixed(0)}`)
  console.log(`  p95: ${percentile(latencies, 95).toFixed(0)}`)
  console.log(`  p99: ${percentile(latencies, 99).toFixed(0)}`)
  console.log(`  max: ${latencies.length ? latencies[latencies.length - 1].toFixed(0) : 0}`)

  if (args.cleanup) {
    console.log('\n[load-test] limpando sessoes de teste (clear-test)...')
    const cleaned = await clearTestSessions(cookie)
    console.log(cleaned ? '[load-test] sessoes de teste removidas.' : '[load-test] falha ao limpar - remova manualmente pelo /admin.')
  } else {
    console.log(`\n[load-test] sessao "${sessionSlug}" NAO foi limpa (rode com --cleanup, ou limpe pelo /admin).`)
  }
}

main().catch((err) => {
  console.error('[load-test] erro fatal:', err)
  process.exit(1)
})
