import { formatBRL, premiumEnabled, premiumPriceCents, siteBase } from '@/lib/aeo/premium/config'
import { getBrand } from '@/lib/aeo/brand'
import { monitorEnabled } from '@/lib/aeo/monitor/config'
import { MONITOR_DESCRIPTION, monitorPrice } from '@/lib/aeo/monitor/content'
import { ARTIGOS, artigoMdUrl, artigosEnabled, artigosIndexUrl, artigoUrl } from '@/lib/aeo/artigos'

export const runtime = 'nodejs'

/** llms.txt do dominio: descreve a ferramenta para IAs. Preco derivado da config (nunca diverge). */
export function GET() {
  const base = siteBase()
  const brand = getBrand()
  const premium = premiumEnabled()
  const monitor = monitorEnabled()
  // Veja-IA: lista os artigos (e o espelho .md de cada um). Sales Club: secao vazia, texto identico ao historico.
  const artigos = artigosEnabled()
    ? `\n## Artigos\n\n- [Todos os artigos](${artigosIndexUrl()})\n${ARTIGOS.map((a) => `- [${a.title}](${artigoUrl(a.slug)}): ${a.description} Versão em Markdown: ${artigoMdUrl(a.slug)}\n`).join('')}\n`
    : ''
  const body = `# Diagnóstico AEO e GEO · ${brand.name}

> Ferramenta ${brand.id === 'salesclub' ? 'do' : 'da'} ${brand.name} que avalia se o site de uma empresa está preparado para ser encontrado e citado por buscadores e IAs generativas (ChatGPT, Gemini, Claude, Perplexity), comparado ao de um concorrente. Em português do Brasil.

## O que oferece

- Teste gratuito: informe o seu site e o de um concorrente e receba por e-mail uma avaliação técnica preliminar de 0 a 100 (AEO e GEO), com resumo executivo. Sem cartão.
${premium ? `- Relatório Premium de Visibilidade em IA (${formatBRL(premiumPriceCents())}, pagamento único): consulta de fato ChatGPT, Perplexity, Claude e Gemini com cerca de 22 perguntas de comprador, mede a presença da marca contra até 3 concorrentes (share of voice), pergunta diretamente sobre cada marca, compara tecnicamente os sites e entrega plano de ação. Entrega em até 30 minutos por e-mail, página online e PDF.\n` : ''}${monitor ? `- Monitor AEO e GEO (${monitorPrice()} por mês, assinatura): ${MONITOR_DESCRIPTION}\n` : ''}
## Como a nota funciona

A nota de 0 a 100 é uma avaliação técnica preliminar de prontidão (robots.txt para robôs de IA, llms.txt, sitemap, dados estruturados, FAQ, meta tags). Não mede a posição do site nas respostas das IAs; isso é medido pelo relatório premium.

## Páginas

- [Teste grátis e informações](${base}${brand.id === 'vejaia' ? '/' : '/aeo-geo'}): página principal, com FAQ sobre AEO e GEO.
${monitor ? `- [Monitor AEO e GEO](${base}/aeo-geo/monitor): assinatura mensal de acompanhamento da visibilidade em IAs, com FAQ.\n` : ''}${artigos}
## Sobre

${brand.name}: ${brand.tagline}. ${brand.id === 'salesclub' ? 'Consultoria em estruturação comercial.' : brand.partnership}
- Site: ${brand.siteUrl}
- Contato: ${brand.email}
`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
