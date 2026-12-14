/** Copy da LP /aeo-geo/monitor (fonte unica: render da pagina, JSON-LD FAQPage e llms.txt). Tom: decisor de negocio, sem jargao. */
import { getBrand } from '../brand'
import { formatBRL, premiumPriceCents } from '../premium/config'
import { MONITOR_PRICE_CENTS } from './config'

export const MONITOR_TITLE = 'Monitor AEO e GEO: acompanhe todo mês se as IAs recomendam sua empresa'
export const MONITOR_DESCRIPTION =
  'Medição mensal automática da sua presença no ChatGPT, Perplexity, Claude e Gemini contra até 3 concorrentes, com página de evolução e alerta quando alguém passa você. R$ 197 por mês.'

export const MONITOR_ITEMS = [
  { t: 'Medição automática todo mês.', d: 'Todo mês refazemos as perguntas de comprador ao ChatGPT, ao Perplexity, ao Claude e ao Gemini e medimos quem foi citado: a sua empresa e até 3 concorrentes.' },
  { t: 'Primeira medição na hora.', d: 'Ao assinar, a primeira medição começa imediatamente e o relatório completo chega no seu e-mail em até 30 minutos, com página online e PDF.' },
  { t: 'Página de evolução.', d: 'Um endereço só seu, com o placar do mês contra os anteriores, o que subiu, o que caiu e a lista de todos os relatórios.' },
  { t: 'Alerta de ultrapassagem.', d: 'Se um concorrente passar a sua empresa no placar geral, o e-mail do mês abre com esse aviso em destaque, antes de qualquer outro assunto.' },
  { t: 'Plano de ação a cada rodada.', d: 'Cada relatório mensal traz as perguntas em que o concorrente aparece e você não, o comparativo técnico dos sites e as duas trilhas de ação: conteúdo e técnica.' },
  { t: 'Cancelamento sem burocracia.', d: 'Você cancela quando quiser, sozinho, pelo link que vai em todo e-mail e na página de evolução. Sem multa e sem fidelidade.' },
]

export const MONITOR_STEPS = [
  { t: 'Você assina e informa o seu site e até 3 concorrentes.', d: 'Leva dois minutos. O pagamento é recorrente e seguro, pelo Stripe.' },
  { t: 'Medimos na hora.', d: 'A primeira rodada começa assim que o pagamento é confirmado e vira o seu ponto de partida.' },
  { t: 'Medimos de novo todo mês.', d: 'Sem você pedir nada. Cada rodada é comparada com a anterior.' },
  { t: 'Você recebe o relatório, a evolução e, se for o caso, o alerta.', d: 'Tudo por e-mail, com a página de evolução sempre atualizada.' },
]

export function monitorPrice(): string {
  return formatBRL(MONITOR_PRICE_CENTS)
}

/** Dois relatorios avulsos: derivado do preco do avulso, nunca digitado. */
export function twoSingleReports(): string {
  return formatBRL(premiumPriceCents() * 2)
}

export function monitorFaq(): { q: string; a: string }[] {
  const price = monitorPrice()
  return [
    { q: 'O que é o Monitor AEO e GEO?', a: `É uma assinatura mensal de ${price} que mede, todo mês e de forma automática, se o ChatGPT, o Perplexity, o Claude e o Gemini citam a sua empresa quando um comprador pergunta sobre o seu mercado, comparada a até 3 concorrentes. Você recebe o relatório completo por e-mail, uma página com a evolução mês a mês e um alerta quando um concorrente passa você.` },
    { q: 'Qual a diferença para o relatório avulso?', a: `A medição é a mesma. No relatório avulso você pede, paga e recebe uma fotografia de um momento. No Monitor a fotografia se repete todo mês sozinha, e cada nova rodada é comparada com a anterior: é isso que mostra se a sua visibilidade está subindo, caindo ou se um concorrente está se aproximando. Dois relatórios avulsos custam ${twoSingleReports()}; o Monitor custa ${price} por mês.` },
    { q: 'Como funciona a cobrança?', a: `A cobrança é recorrente, de ${price} por mês, no cartão, até você cancelar. O primeiro pagamento acontece ao assinar e a primeira medição começa em seguida. A forma de pagamento e as faturas ficam no portal seguro do Stripe.` },
    { q: 'Como cancelo?', a: 'Pelo link "gerenciar assinatura" que vai em todo e-mail mensal e na sua página de evolução. Ele abre o portal do Stripe, onde você cancela sozinho. Não há multa nem fidelidade. Depois de cancelar, as medições mensais param, e os relatórios que você já recebeu continuam acessíveis pelos links.' },
    { q: 'Como funciona o alerta de ultrapassagem?', a: 'A cada rodada comparamos o placar com o da anterior. Se um concorrente passou a sua empresa na participação nas citações das IAs (o share of voice), o e-mail do mês abre com esse aviso, mostrando como estava antes e como ficou. Se ninguém passou você, o e-mail traz só a evolução.' },
    { q: 'As respostas das IAs mudam. Posso confiar no resultado?', a: 'As respostas de uma IA variam de uma consulta para outra, e por isso uma medição isolada é uma fotografia, não um número exato. Pequenas oscilações de um mês para o outro são normais. O valor do acompanhamento mensal está na tendência: a direção em que você e os concorrentes caminham ao longo dos meses.' },
    { q: 'Posso trocar os concorrentes depois?', a: `Por enquanto, a troca é feita pelo nosso time. Escreva para ${getBrand().email} com a nova lista e ajustamos para as próximas rodadas.` },
    { q: 'Meus dados ficam seguros?', a: `Analisamos apenas informações públicas dos sites que você informa. Pedimos o seu e-mail para enviar os relatórios e o seu WhatsApp para contato sobre o serviço, e tratamos os dados conforme a LGPD. Para gerar cada relatório, os endereços dos sites e a descrição informada são enviados a provedores de IA sediados nos EUA (OpenAI, Anthropic, Google e Perplexity). Não enviamos o seu e-mail, nome nem WhatsApp a eles. Você pode pedir a exclusão dos seus dados a qualquer momento pelo e-mail ${getBrand().email}.` },
  ]
}
