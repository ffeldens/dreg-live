/**
 * Pipeline da nuvem de palavras (PRD secao 8). Roda inteiramente no
 * cliente, recalculado a cada nova resposta.
 *
 * Passos: normalizar -> preservar bigramas -> remover stopwords ->
 * agrupar sinonimos -> contar -> filtrar (min 2 ocorrencias) -> top 40 ->
 * tamanho proporcional a raiz quadrada da frequencia.
 */

export interface WordCloudTerm {
  /** Forma de exibicao, com acento. */
  text: string
  count: number
  /** Peso relativo (raiz quadrada da frequencia) para dimensionar a fonte. */
  weight: number
}

const MIN_OCCURRENCES = 2
const MAX_TERMS = 40
export const WORDCLOUD_FALLBACK_THRESHOLD = 5

// --- Stopwords -------------------------------------------------------

// Lista geral PT-BR: artigos, preposicoes, pronomes, conjuncoes, verbos
// auxiliares e advérbios comuns que nao carregam significado sozinhos.
const GENERAL_STOPWORDS = [
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'pelo', 'pela', 'pelos', 'pelas', 'para', 'pra', 'com', 'sem',
  'sobre', 'entre', 'ate', 'desde', 'apos', 'ante', 'sob', 'perante',
  'num', 'numa', 'nesse', 'nessa', 'neste', 'nesta', 'nisso', 'nisto',
  'ao', 'aos', 'a', 'as',
  'eu', 'tu', 'ele', 'ela', 'nos', 'vos', 'eles', 'elas', 'voce', 'voces',
  'me', 'te', 'se', 'lhe', 'lhes', 'mim', 'comigo', 'contigo', 'conosco',
  'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas',
  'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas',
  'isso', 'isto', 'aquilo', 'este', 'esta', 'estes', 'estas',
  'esse', 'essa', 'esses', 'essas', 'aquele', 'aquela', 'aqueles', 'aquelas',
  'que', 'qual', 'quais', 'quem', 'onde', 'quando', 'como', 'porque', 'porque',
  'e', 'ou', 'mas', 'porem', 'contudo', 'entretanto', 'todavia', 'pois',
  'se', 'nem', 'tambem', 'ja', 'ainda', 'sempre', 'nunca', 'so', 'apenas',
  'nao', 'sim', 'bem', 'mal', 'la', 'ca', 'aqui', 'ali', 'aí',
  'ser', 'sou', 'e', 'somos', 'sao', 'era', 'eram', 'foi', 'foram', 'sendo', 'sido',
  'estar', 'esta', 'estou', 'estamos', 'estao', 'estava', 'estavam', 'esteve',
  'ter', 'tenho', 'tem', 'temos', 'tem', 'tinha', 'tinham', 'teve', 'houve', 'ha',
  'vai', 'vao', 'vou', 'vamos', 'vier', 'virao',
  'um', 'uma', 'dois', 'duas',
  'mais', 'menos', 'muito', 'muita', 'muitos', 'muitas', 'pouco', 'pouca', 'poucos', 'poucas',
  'todo', 'toda', 'todos', 'todas', 'outro', 'outra', 'outros', 'outras',
  'algum', 'alguma', 'alguns', 'algumas', 'nenhum', 'nenhuma',
  'cada', 'qualquer', 'quaisquer', 'tal', 'tais',
]

// Stopwords especificas do dominio (nao informam nada neste contexto).
// "falta" e a mais provavel de dominar a nuvem - remover, mas manter o
// substantivo que a segue (ex.: "falta processo" -> so "processo" conta).
const DOMAIN_STOPWORDS = [
  'vendas', 'comercial', 'empresa', 'time', 'equipe', 'cliente', 'clientes',
  'gente', 'coisa', 'hoje', 'muito', 'pouco', 'mais', 'menos', 'falta', 'fazer',
]

const STOPWORDS = new Set([...GENERAL_STOPWORDS, ...DOMAIN_STOPWORDS].map(stripAccents))

// --- Bigramas preservados ---------------------------------------------

// Expressoes ("bigramas" no sentido de 2 palavras de conteudo - algumas
// tem uma preposicao no meio, ex. "geracao [de] leads", totalizando 3
// tokens) que devem ser mantidas inteiras, antes de tokenizar palavras
// isoladas. Chave normalizada (sem acento) -> forma de exibicao (com
// acento). Ordenadas das mais longas para as mais curtas, para casar a
// expressao mais especifica primeiro.
const PRESERVED_PHRASES: Array<{ words: string[]; key: string; display: string }> = [
  { words: ['geracao', 'de', 'leads'], key: 'geracao de leads', display: 'geração de leads' },
  { words: ['taxa', 'de', 'conversao'], key: 'taxa de conversao', display: 'taxa de conversão' },
  { words: ['ciclo', 'de', 'vendas'], key: 'ciclo de vendas', display: 'ciclo de vendas' },
  { words: ['time', 'comercial'], key: 'time comercial', display: 'time comercial' },
  { words: ['follow', 'up'], key: 'follow up', display: 'follow up' },
].sort((a, b) => b.words.length - a.words.length)

// --- Sinonimos ----------------------------------------------------------

// Normalizado (sem acento) -> { key canonico, forma de exibicao }
const SYNONYMS: Record<string, { key: string; display: string }> = {}
function registerSynonymGroup(words: string[], display: string) {
  const key = stripAccents(display)
  for (const w of words) {
    SYNONYMS[stripAccents(w)] = { key, display }
  }
}
registerSynonymGroup(['lead', 'leads', 'prospect', 'prospects'], 'leads')
registerSynonymGroup(['crm', 'sistema', 'sistemas', 'pipedrive', 'hubspot'], 'CRM')
registerSynonymGroup(['treinamento', 'treinamentos', 'capacitacao', 'capacitação'], 'treinamento')
registerSynonymGroup(['meta', 'metas'], 'metas')
registerSynonymGroup(['processo', 'processos'], 'processo')
registerSynonymGroup(['previsibilidade', 'previsivel', 'previsível'], 'previsibilidade')

// --- Helpers --------------------------------------------------------------

function stripAccents(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/** Extrai tokens (sequencias de letras, incl. acentuadas) de um texto. */
function tokenize(text: string): string[] {
  return text.match(/\p{L}+/gu) ?? []
}

export function shouldShowWordCloudFallback(openAnswerCount: number): boolean {
  return openAnswerCount < WORDCLOUD_FALLBACK_THRESHOLD
}

/**
 * Constroi a nuvem de palavras a partir das respostas abertas.
 * Recebe a lista de textos brutos (ja filtrados por `hidden`).
 */
export function buildWordCloud(openAnswers: string[]): WordCloudTerm[] {
  const counts = new Map<string, { display: string; count: number }>()

  for (const answer of openAnswers) {
    const tokens = tokenize(answer)
    const normalized = tokens.map((t) => t.toLowerCase())
    const stripped = normalized.map(stripAccents)

    let i = 0
    while (i < tokens.length) {
      // Tenta casar uma expressao preservada (2 ou 3 tokens consecutivos),
      // testando as mais longas primeiro.
      const matched = PRESERVED_PHRASES.find((p) => {
        if (i + p.words.length > stripped.length) return false
        for (let k = 0; k < p.words.length; k++) {
          if (stripped[i + k] !== p.words[k]) return false
        }
        return true
      })
      if (matched) {
        bump(counts, matched.key, matched.display)
        i += matched.words.length
        continue
      }

      const norm = normalized[i]!
      const key = stripped[i]!

      if (key.length < 2 || STOPWORDS.has(key)) {
        i += 1
        continue
      }

      const synonym = SYNONYMS[key]
      if (synonym) {
        bump(counts, synonym.key, synonym.display)
      } else {
        bump(counts, key, norm)
      }
      i += 1
    }
  }

  const terms = Array.from(counts.values())
    .filter((t) => t.count >= MIN_OCCURRENCES)
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_TERMS)
    .map((t) => ({ text: t.display, count: t.count, weight: Math.sqrt(t.count) }))

  return terms
}

function bump(counts: Map<string, { display: string; count: number }>, key: string, display: string) {
  const existing = counts.get(key)
  if (existing) {
    existing.count += 1
  } else {
    counts.set(key, { display, count: 1 })
  }
}

/** Paleta de 3 tons da marca para a nuvem (sem rotacao de texto). */
export const WORDCLOUD_PALETTE = ['#FA0100', '#AF0002', '#F8F9FC'] as const
