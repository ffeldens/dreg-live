/** Copy da LP /aeo-geo (fonte unica: render da pagina, JSON-LD FAQPage e llms.txt). Redacao: Chandler. */
import { getBrand } from '../brand'
import { formatBRL, premiumPriceCents } from '../premium/config'

export const LP_TITLE = 'Como aparecer no ChatGPT: teste grátis do seu site'
export const LP_DESCRIPTION =
  'Seu site aparece nas IAs? Teste grátis de prontidão para ChatGPT, Gemini e Perplexity (AEO e GEO). Nota de 0 a 100 por e-mail, na hora.'

export const CHECKS = [
  { t: 'Acesso dos robôs de IA (arquivo robots.txt)', d: 'É o arquivo que diz a cada robô se ele pode ou não ler o seu site. Alguns sites bloqueiam os robôs do ChatGPT, do Claude ou do Gemini sem saber. Se o robô não entra, a IA não aprende sobre você.' },
  { t: 'Guia para IAs (arquivo llms.txt)', d: 'Um arquivo novo, escrito para as IAs, que resume o que a sua empresa faz e quais páginas importam. Ainda não é obrigatório, mas é um sinal de que o site foi pensado para ser lido por máquinas.' },
  { t: 'Mapa do site (sitemap)', d: 'A lista de páginas que o seu site entrega para buscadores. Sem ele, páginas importantes podem passar despercebidas.' },
  { t: 'Dados estruturados', d: 'Etiquetas invisíveis no código que dizem, em formato padronizado, "esta é uma empresa", "este é um serviço", "esta é a pergunta e esta é a resposta". É a forma mais direta de uma máquina entender o seu negócio sem adivinhar.' },
  { t: 'Perguntas e respostas (FAQ)', d: 'IAs adoram conteúdo no formato de pergunta e resposta, porque é exatamente o que elas entregam ao usuário. Verificamos se o seu site tem esse tipo de conteúdo e se ele está bem marcado.' },
  { t: 'Título e descrição das páginas (meta tags)', d: 'O texto que aparece nos resultados de busca e que resume cada página. Quando está vazio, repetido ou confuso, o buscador e a IA têm menos para trabalhar.' },
]

export const STEPS = [
  { t: 'Informe dois endereços.', d: 'O site da sua empresa e o de um concorrente. Colocar o concorrente dá referência: a nota de uma empresa só diz pouco, a comparação diz bastante.' },
  { t: 'Nós analisamos os dois sites.', d: 'Lemos as páginas públicas e verificamos os pontos técnicos que fazem diferença para buscadores e IAs. Não pedimos acesso ao seu sistema nem instalamos nada.' },
  { t: 'Você recebe o resultado por e-mail.', d: 'Uma avaliação técnica preliminar de 0 a 100 para cada site e um resumo executivo em linguagem de negócio: o que está bom, o que está faltando e o que priorizar.' },
]

export const PREMIUM_ITEMS = [
  { t: 'Leitura do seu negócio.', d: 'A IA lê o seu site e extrai a sua proposta de valor, para que as perguntas partam do que você realmente vende.' },
  { t: 'Cerca de 22 perguntas de comprador.', d: 'O tipo de pergunta que um cliente em potencial faria antes de contratar alguém como você.' },
  { t: 'Consulta de verdade a quatro IAs.', d: 'Fazemos essas perguntas ao ChatGPT, ao Perplexity, ao Claude e ao Gemini e registramos as respostas.' },
  { t: 'Presença da sua marca contra até 3 concorrentes.', d: 'Em cada resposta, medimos quem foi citado e quanto espaço cada empresa ocupa. Isso é o que chamamos de share of voice: a fatia da conversa que é sua.' },
  { t: 'O que as IAs dizem sobre cada marca.', d: 'Perguntas diretas sobre a sua empresa e sobre cada concorrente, para ver como as IAs descrevem cada uma (e quando nem conhecem).' },
  { t: 'Comparativo técnico dos 4 sites.', d: 'O seu site lado a lado com os concorrentes, nos mesmos critérios do teste gratuito.' },
  { t: 'Plano de ação em duas trilhas.', d: 'Uma trilha técnica, para o time de site ou de TI. Uma trilha de conteúdo, para marketing e vendas. Cada uma com o que fazer primeiro.' },
]

export function faq(): { q: string; a: string }[] {
  const price = formatBRL(premiumPriceCents())
  return [
    { q: 'O que é AEO?', a: 'AEO significa Answer Engine Optimization, ou otimização para mecanismos de resposta. É o conjunto de ajustes que ajuda o seu site a ser usado como resposta direta quando alguém faz uma pergunta a um buscador ou assistente, em vez de só aparecer numa lista de links. Na prática: conteúdo claro, organizado em perguntas e respostas, e marcado de um jeito que as máquinas entendem.' },
    { q: 'O que é GEO?', a: 'GEO significa Generative Engine Optimization, ou otimização para mecanismos generativos. É o trabalho de fazer a sua empresa ser encontrada, compreendida e citada por IAs que geram respostas, como ChatGPT, Gemini, Claude e Perplexity. AEO e GEO caminham juntos: o primeiro foca em responder perguntas, o segundo em ser citado por quem gera o texto da resposta.' },
    { q: 'Como fazer meu site aparecer no ChatGPT?', a: 'Não existe botão nem pagamento que garanta isso. O que existe é preparação. Primeiro, o site precisa permitir que os robôs de IA o leiam. Segundo, precisa explicar com clareza o que a empresa faz, para quem e em quais situações. Terceiro, precisa de conteúdo que responda às perguntas reais dos seus clientes, com dados estruturados que facilitem a leitura por máquinas. E a marca precisa ser mencionada em fontes confiáveis fora do seu próprio site. O diagnóstico gratuito mostra como está a parte técnica. O relatório completo mostra também o que as IAs dizem hoje sobre o seu mercado.' },
    { q: 'Meu site não aparece nas IAs. Isso quer dizer que ele está errado?', a: 'Não necessariamente. Pode ser que as IAs não consigam ler o site, que ele não deixe claro o que a empresa faz, ou que concorrentes tenham mais conteúdo e mais menções. São causas diferentes, com soluções diferentes. O diagnóstico ajuda a separar o que é problema técnico do que é falta de conteúdo.' },
    { q: 'O teste é grátis mesmo?', a: 'É. Você informa o seu site e o de um concorrente, e recebe a avaliação por e-mail sem pagar nada e sem cadastrar cartão. O relatório completo é um produto à parte, opcional.' },
    { q: 'O que a nota de 0 a 100 significa?', a: 'É uma avaliação técnica preliminar de prontidão: mede se o seu site tem os elementos que ajudam buscadores e IAs a encontrá-lo e entendê-lo. Ela não mede em que posição você aparece nas respostas do ChatGPT ou de outras IAs. Isso é medido no relatório completo, consultando as IAs de verdade.' },
    { q: 'Quanto custa o relatório completo?', a: `${price}, pagamento único. Ele inclui a consulta a ChatGPT, Perplexity, Claude e Gemini com cerca de 22 perguntas de comprador, a medição da presença da sua marca contra até 3 concorrentes, perguntas diretas sobre cada marca, o comparativo técnico dos quatro sites e um plano de ação em duas trilhas, técnica e de conteúdo. O relatório chega em até 30 minutos, por e-mail, com página online e PDF. Se você tem um código promocional ${getBrand().promoOwner}, há um campo no pedido para usá-lo.` },
    { q: 'Meus dados ficam seguros?', a: `Analisamos apenas informações públicas dos sites que você informa. Pedimos o seu e-mail para enviar o resultado e para falar sobre o diagnóstico, e tratamos os dados conforme a LGPD (Lei Geral de Proteção de Dados). No relatório completo, os endereços dos sites e a descrição informada são enviados a provedores de IA sediados nos EUA (OpenAI, Anthropic, Google e Perplexity) para gerar as perguntas e consultar as respostas. Você pode pedir a exclusão dos seus dados a qualquer momento pelo e-mail ${getBrand().email}.` },
  ]
}
