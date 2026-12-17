/** Copy e regras de preco da LP da Veja-IA (so BRAND=vejaia). A marca Sales Club nao le nada daqui. */
import { formatBRL, priceFor, premiumPriceCents } from '../premium/config'
import { MONITOR_PRICE_CENTS } from '../monitor/config'
import { PREMIUM_ITEMS } from './content'

/** Codigo divulgado na pagina (decisao do Felipe em 17/12/2026). O valor vem da tabela de promocoes, nunca digitado. */
export const PUBLIC_PROMO_CODE = 'SALESCLUBE'

export const GUARANTEE = 'Garantia de 7 dias: não gostou, devolvemos.'

/** Ancoragem do relatorio: "de R$ 99 por R$ 47 com o codigo". null quando o codigo nao esta configurado (a pagina so mostra o preco cheio). */
export function premiumAnchor(): { full: string; promo: string; code: string } | null {
  const p = priceFor(PUBLIC_PROMO_CODE)
  if (!p.promoApplied || p.cents <= 0 || p.cents >= p.full) return null
  return { full: formatBRL(p.full), promo: formatBRL(p.cents), code: PUBLIC_PROMO_CODE }
}

const pick = (idx: number[]) => idx.map((i) => PREMIUM_ITEMS[i]).filter((x): x is (typeof PREMIUM_ITEMS)[number] => !!x)
export const PREMIUM_HIGHLIGHTS = pick([1, 2, 3, 6])
export const PREMIUM_MORE = pick([0, 4, 5])

export function planPrices() {
  return { premium: formatBRL(premiumPriceCents()), monitor: formatBRL(MONITOR_PRICE_CENTS), two: formatBRL(premiumPriceCents() * 2) }
}

/** Primeira frase de um texto (para o resumo do cartao; o texto inteiro fica no "saiba mais"). */
export function firstSentence(s: string): string {
  const i = s.indexOf('. ')
  return i > 0 ? s.slice(0, i + 1) : s
}
