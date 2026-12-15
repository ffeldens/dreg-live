import type { Artigo } from '../types'

/** Artigo 3 da Veja-IA. Texto: Chandler. Links internos em caminho relativo (o espelho .md os torna absolutos). */
export const ARTIGO_METODOLOGIA: Artigo = {
  slug: 'como-a-veja-ia-mede-visibilidade-em-ia',
  title: 'O método Veja-IA: como medimos se uma marca aparece nas respostas de ChatGPT, Gemini, Perplexity e Claude',
  metaTitle: 'O método Veja-IA: como medimos a visibilidade da marca nas IAs',
  description: 'Como a Veja-IA gera as perguntas, em quais assistentes mede, como detecta a marca e o que o método não consegue dizer. Transparência sobre a medição.',
  datePublished: '2026-12-15',
  dateModified: '2026-12-15',
  markdown: `A Veja-IA mede visibilidade em IA de um jeito simples de explicar: gera as perguntas que um comprador faria, faz essas perguntas a quatro assistentes e verifica se a marca aparece na resposta. Esta página descreve como o método funciona e o que ele não consegue dizer, inclusive quais versões dos assistentes consultamos. Quem contrata uma medição tem o direito de saber exatamente o que está sendo medido.

## O que a Veja-IA mede?

A Veja-IA mede uma coisa: **a presença de uma marca nas respostas que assistentes de IA dão a perguntas de comprador.**

Ela não mede quantas pessoas perguntaram aquilo, não mede vendas geradas e não mede reputação em sentido amplo. Mede se o nome da empresa aparece no texto da resposta ou se o site dela aparece entre as fontes citadas. Também não avalia o tom da menção nem a posição da marca na resposta: ser citado como alternativa a evitar conta como presença.

## Como a Veja-IA decide quais perguntas fazer?

As perguntas não são copiadas de uma lista genérica. São geradas por IA a partir do que o site da empresa diz sobre si: o que ela vende, para quem, em que categoria atua, que problema resolve e quais decisões o comprador precisa tomar até contratar. Saem no formato em que um comprador costuma perguntar.

O resultado são perguntas sem o nome da empresa. Isso é essencial. Perguntar pelo nome da marca só confirma que o assistente conhece a marca. O que interessa saber é se ela surge quando o comprador ainda não sabe que ela existe.

Além dessas, a medição faz algumas perguntas diretas sobre cada marca, por exemplo se ela faz um bom trabalho na categoria. Essas respostas alimentam a seção sobre o que as IAs dizem das marcas e a leitura de sentimento, e ficam fora do placar de presença.

No Relatório Premium, o conjunto tem entre 20 e 22 perguntas por empresa. No teste gratuito, a sonda é menor e serve como amostra.

## Em quais motores a medição é feita?

Em quatro: ChatGPT (OpenAI), Gemini (Google), Perplexity e Claude (Anthropic). A mesma pergunta é feita nos quatro, porque cada assistente tem seu modelo e seu comportamento, e a marca pode aparecer num e não em outro. Saber em qual aparece, e em qual some, ajuda a decidir o que investigar primeiro. Na medição completa, ChatGPT, Perplexity e Gemini buscam na web; o Claude responde de memória. Só nos motores com busca as fontes citadas entram na conta.

### Quais versões consultamos?

As perguntas são feitas por API. Na medição completa (relatório pago e Monitor), consultamos versões robustas de cada fornecedor (hoje: GPT-4.1 com busca na web, Claude Sonnet, Gemini Pro e Perplexity Sonar Pro). O Claude responde de memória, sem busca. No teste gratuito, a amostra usa versões de custo reduzido. Mesmo assim, nenhum resultado reproduz os aplicativos de consumo: as consultas não carregam histórico, localização nem preferências de quem pergunta, e por isso o resultado de uma pergunta no seu celular pode ser diferente do resultado do relatório. O relatório declara, na própria medição, qual versão de cada assistente foi consultada e se a busca estava ativa.

## Como a Veja-IA detecta que a marca foi citada?

A detecção é feita por dois sinais:

1. **Menção por nome.** O nome da marca aparece no texto da resposta.
2. **Menção por domínio.** O endereço do site da empresa aparece na resposta ou entre as fontes que o assistente apresenta.

Qualquer um dos dois conta como presença. O registro guarda qual dos sinais ocorreu, em qual pergunta e em qual motor.

Atenção: aparecer como fonte não é o mesmo que ser recomendado. Motores que fazem busca na web (como ChatGPT, Perplexity e Gemini na medição completa) citam fontes com mais frequência, então tendem a registrar mais presença. Leia os trechos de resposta no relatório para separar os dois casos.

Detectamos a marca pelo nome e pelo endereço do site, ignorando termos genéricos e nomes muito curtos para reduzir falsos positivos. A detecção por nome é literal: ela não distingue a sua marca de outra empresa, produto ou palavra com o mesmo nome. Se o nome da sua marca é comum, trate a presença por nome com cautela e confira os trechos de resposta no relatório.

## Uma rodada é um retrato do momento: por que isso importa?

Cada medição é uma rodada: as perguntas são feitas uma vez em cada motor, naquele momento. O resultado é um retrato do dia.

As respostas de IA têm variação natural. A mesma pergunta, repetida mais tarde, pode trazer outras marcas, em outra ordem, com outras fontes. Os motores também são atualizados com frequência. Por isso:

- Uma única rodada **não** é uma média estatística da presença da marca.
- Uma ausência numa rodada **não** prova que a marca nunca aparece.
- Uma presença numa rodada **não** prova que aparece sempre.

Para ler tendência, é preciso repetir a medição. É esse o papel do Monitor mensal.

## O que o relatório entrega?

O **Relatório Premium (R$ 99)** reúne:

- O resultado das 20 a 22 perguntas de comprador nos quatro motores, mostrando em quais a marca aparece e em quais não.
- A avaliação técnica do site: se os robôs de IA conseguem acessá-lo, como está a página inicial e se existem arquivos de apoio, como sitemap e llms.txt.
- Um plano de ação em duas frentes: ajustes técnicos e conteúdo a produzir, priorizados a partir do que a medição revelou.

O **teste gratuito** entrega uma avaliação técnica preliminar do site e uma sonda de três perguntas em dois assistentes (ChatGPT e Claude, sem busca na web), para você ver o formato antes de decidir.

O **Monitor mensal (R$ 197)** repete a medição todo mês e mantém uma página de evolução, para acompanhar a direção ao longo do tempo. Mudanças de um mês para o outro podem vir da variação natural dos assistentes ou de atualizações deles, e não só das ações feitas no site.

## O que o método não faz?

Esta lista é parte do método, não rodapé.

- **Não garante citação.** A Veja-IA diagnostica e orienta. Nenhum serviço controla o que um assistente decide responder.
- **Não substitui o conhecimento do seu mercado.** Perguntas geradas a partir do que o site diz sobre a empresa são um ponto de partida, mas você conhece compradores e objeções que o site não captura.
- **Não mede todas as perguntas possíveis.** Cobre um conjunto de perguntas plausíveis de comprador, não uma amostra estatística do que as pessoas realmente perguntam.
- **Não reproduz a experiência individual.** As consultas não carregam histórico, localização ou preferências de nenhum usuário.
- **Não equivale a nota técnica.** A avaliação do site e a presença nas respostas são medidas separadas, e podem divergir. Quando divergem, essa divergência já é um achado.

## Como interpretar o resultado?

Três leituras comuns:

- **Marca presente em vários motores e perguntas.** Boa base. O trabalho passa a ser manter e ampliar para perguntas onde ainda falta.
- **Marca presente em um motor e ausente nos demais.** Pode indicar dependência de uma fonte específica. Vale entender por que os outros não a enxergam.
- **Marca ausente em quase tudo.** Ponto de partida claro. Pode indicar falta de conteúdo que responda perguntas de comprador ou pouca presença em fontes que os assistentes consultam; o plano de ação aponta hipóteses por onde começar.

Em qualquer caso, a leitura correta é de direção, não de sentença.

## Como a avaliação técnica do site se encaixa na medição?

A medição das respostas diz o que acontece. A avaliação técnica verifica pré-condições: se os robôs de IA têm acesso liberado, como está a página inicial, e se existem sitemap e arquivos de apoio como o llms.txt. Ela não explica sozinha por que uma marca aparece ou não. Já medimos site com nota técnica máxima e presença zero.

As duas camadas são reportadas separadamente de propósito. Misturar tudo numa nota única esconderia justamente os casos mais interessantes, como o site bem preparado cuja marca não aparece, ou a marca que aparece apesar de um site frágil. Cada caso pede uma ação diferente, e o plano de ação do relatório respeita essa diferença.

## Quem está por trás do método?

A Veja-IA é uma solução MudAção + Sales Club. A MudAção atua em cultura e gestão; a Sales Club atua em vendas. O método nasceu de uma pergunta que as duas ouvem com frequência de empresas: "meu comprador está me encontrando?".

## Perguntas frequentes

### A Veja-IA usa as mesmas perguntas para todas as empresas?

Não. As perguntas são geradas a partir do que o site de cada empresa diz sobre si, para refletir o que o comprador daquele negócio pergunta.

### Por que as perguntas não citam o nome da minha empresa?

Porque o objetivo é saber se a marca surge espontaneamente quando o comprador ainda está comparando. Citar o nome tornaria o teste inútil.

### Duas medições seguidas vão dar o mesmo resultado?

Não necessariamente. As respostas de IA variam entre consultas, às vezes bastante, e por isso a leitura de tendência pede medições recorrentes.

### Qual a diferença entre o Relatório Premium e o Monitor?

O Relatório Premium é uma medição completa, com plano de ação. O Monitor repete essa medição todo mês e mostra a evolução ao longo do tempo.

### A medição afeta o desempenho do meu site?

A avaliação faz cerca de oito requisições comuns às páginas públicas do seu site (a página inicial e arquivos como robots.txt, sitemap.xml e llms.txt), em ritmo moderado e sem acessar áreas restritas. É um volume equivalente a uma visita leve e não deve afetar o desempenho do site. As perguntas são feitas aos assistentes de IA, e não ao seu site.

### Que dados vão para os fornecedores de IA?

Para gerar e fazer as perguntas, enviamos aos fornecedores de IA (OpenAI, Anthropic, Google e Perplexity) informações públicas do seu site e as perguntas geradas a partir delas. Os seus dados de contato não fazem parte dessas consultas.

## Faça o primeiro teste

Comece pelo teste gratuito em [vejaia.com.br](/) e veja o método em ação sobre o seu próprio site.

*ChatGPT, Claude, Gemini e Perplexity são marcas de seus respectivos titulares; a Veja-IA não tem vínculo com eles.*
`,
}
