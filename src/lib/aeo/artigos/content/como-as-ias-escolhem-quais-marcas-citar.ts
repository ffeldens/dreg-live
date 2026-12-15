import type { Artigo } from '../types'

/** Artigo 2 da Veja-IA. Texto: Chandler. Links internos em caminho relativo (o espelho .md os torna absolutos). */
export const ARTIGO_COMO_IAS_ESCOLHEM: Artigo = {
  slug: 'como-as-ias-escolhem-quais-marcas-citar',
  title: 'Como as IAs escolhem quais marcas citar: o que a prática mostra',
  metaTitle: 'Como as IAs escolhem quais marcas citar',
  description: 'Cinco fatores que a prática mostra e uma advertência: nota técnica alta do site não garante citação nas respostas de ChatGPT, Gemini, Perplexity e Claude.',
  datePublished: '2026-12-15',
  dateModified: '2026-12-15',
  markdown: `Os assistentes de IA não publicam a receita de como escolhem as marcas que citam. O que existe é observação: o que se repete quando se mede, e o que a lógica de funcionamento desses sistemas sugere. Este texto separa o que a prática mostra do que ainda é incerto e termina com uma advertência que quase ninguém faz: nota técnica alta não garante citação.

## Como uma IA decide quais marcas citar?

Não existe um ranking único nem uma regra pública. O assistente recebe uma pergunta, usa o que aprendeu no treinamento, em muitos casos consulta fontes na internet e escreve uma resposta. As marcas que aparecem são as que o sistema consegue associar, com segurança, ao assunto da pergunta.

"Com segurança" é a expressão-chave. Um assistente tende a citar quem está claramente ligado ao tema, em fontes que ele consegue ler e que parecem confiáveis. Tudo o que reduz a dúvida ajuda. Tudo o que cria ambiguidade ou bloqueio atrapalha.

A partir daí, a prática aponta cinco fatores.

## 1. Seu conteúdo responde às perguntas que o comprador faz?

Este é o fator mais importante e o mais negligenciado. A maior parte dos sites de empresa fala sobre a empresa: quem somos, nossa história, nossos valores, nossos serviços. O comprador pergunta outra coisa: "como resolver tal problema?", "o que considerar antes de contratar?", "qual a diferença entre uma opção e outra?".

Se o seu site não tem uma página que responde a essa pergunta de forma direta, o assistente não tem o que citar. Ele vai buscar a resposta em outro lugar, e o outro lugar ganha a menção.

O que costuma funcionar:

- **Título em forma de pergunta**, igual à que o comprador faria.
- **Resposta direta nas primeiras linhas**, antes de qualquer contexto.
- **Um assunto por página.** Páginas que tentam responder tudo não respondem nada com clareza.
- **Linguagem do comprador**, não do departamento de marketing.

Esse é o princípio por trás da estrutura deste próprio site.

## 2. Seu site usa dados estruturados?

Dados estruturados são marcações no código da página que dizem a máquinas, de forma explícita, do que se trata o conteúdo: este é um artigo, esta é uma lista de perguntas e respostas, esta é uma organização, este é o autor.

Um leitor humano não vê essas marcações. Um robô lê com facilidade. Em vez de deduzir o significado do texto, ele recebe o significado declarado.

Na prática, vale marcar ao menos: a organização (nome, endereço do site, canais oficiais), os artigos (título, data, autor) e as seções de perguntas e respostas. Isso não faz o assistente citar você, mas reduz o esforço e o risco de interpretação errada.

## 3. O seu robots.txt deixa os robôs de IA entrarem?

O arquivo robots.txt fica na raiz do site e diz aos robôs quais partes podem ser lidas. Muitos sites têm regras herdadas de outra época, ou configuradas por plataformas, que bloqueiam sem querer os robôs usados pelos assistentes de IA.

Se o robô é barrado na porta, o conteúdo não é lido, e conteúdo não lido não é citado. É o erro mais barato de corrigir e um dos mais comuns de encontrar.

Uma ressalva: bloquear certos robôs pode ser uma decisão legítima, por razões de propriedade intelectual. O problema é o bloqueio acidental, que a empresa nem sabe que existe. Vale conferir o arquivo e decidir conscientemente o que liberar.

## 4. O que é o llms.txt e vale a pena ter?

O llms.txt é uma proposta de arquivo, também na raiz do site, que apresenta em texto simples o que a empresa faz e quais páginas são as mais importantes, escrito para ser lido por modelos de linguagem. Funciona como um índice comentado do site.

Seja honesto com a expectativa. Trata-se de uma convenção recente e não há garantia de que todos os assistentes o consultem. O custo de ter é baixo e o benefício potencial é real, então vale incluir na lista. Mas não trate como solução mágica.

## 5. Há fontes externas que confirmam o que o seu site diz?

Assistentes de IA desconfiam de quem fala só de si. Quando outras fontes independentes mencionam a sua empresa no mesmo contexto, a associação entre a marca e o assunto fica mais firme. Exemplos: matérias na imprensa do setor, perfis em diretórios reconhecidos, citações em artigos de terceiros, participação em eventos, entrevistas, estudos.

Esse fator é o mais lento de construir e o mais difícil de falsificar, e é justamente por isso que pesa. Não se resolve em uma semana nem com truque técnico.

## Se eu fizer tudo isso, a IA vai me citar?

Não necessariamente, e aqui está a advertência que esse tema pede.

Uma avaliação técnica do site pode dar nota alta e, mesmo assim, a marca não aparecer nas respostas. Isso acontece porque a nota mede a preparação, e a citação depende de mais coisas: da concorrência de fontes sobre aquele assunto, do histórico da marca, do que os motores já "sabem", da formulação da pergunta e de uma boa dose de variação entre uma resposta e outra.

Por isso a Veja-IA separa duas coisas que outros tratam como uma só:

- **A avaliação técnica do site**, que diz se a base está pronta.
- **A medição das respostas**, que diz se a marca realmente aparece quando o comprador pergunta.

Quando as duas divergem, a divergência é a informação mais valiosa. Site bem preparado e marca ausente aponta para falta de conteúdo que responda perguntas e de fontes externas. Site mal preparado e marca presente aponta para um risco: a presença pode depender de uma base frágil.

## Em que ordem atacar esses fatores?

Uma ordem prática, do mais barato ao mais demorado:

1. Conferir o robots.txt e remover bloqueios acidentais.
2. Revisar as páginas principais para que respondam perguntas de comprador logo no início.
3. Adicionar dados estruturados às páginas que importam.
4. Publicar o llms.txt.
5. Construir, de forma contínua, presença em fontes externas.

Depois de cada rodada de mudanças, medir de novo. Sem medição, não há como saber o que funcionou.

## Perguntas frequentes

### Existe um fator único que garante a citação?

Não. É um conjunto de fatores que, somados, aumentam a probabilidade. Quem promete um atalho está prometendo o que ninguém controla.

### Bloquear robôs de IA no robots.txt impede que a minha marca seja citada?

Pode reduzir bastante a chance, porque o conteúdo não é lido por aquele robô. Mas um assistente também pode citar a marca com base em outras fontes. De toda forma, o bloqueio deve ser uma decisão consciente, não um acidente.

### O llms.txt é obrigatório?

Não. É uma boa prática de baixo custo, ainda sem garantia de uso por todos os assistentes.

### Por que a minha concorrência aparece e eu não, se o meu site é melhor?

Porque a citação não depende só da qualidade do site. Conta o que existe sobre cada marca nas fontes externas e quão bem o conteúdo responde às perguntas feitas. A medição das respostas mostra onde está a diferença.

### Com que frequência devo medir?

Como as respostas variam e os motores mudam, uma medição recorrente, mensal por exemplo, dá uma leitura mais confiável de tendência do que uma foto isolada.

## Veja onde a sua marca está hoje

Comece pelo teste gratuito em [vejaia.com.br](/): uma avaliação técnica preliminar do site e uma mini-sonda nas respostas das IAs.

*Veja-IA é uma solução MudAção + Sales Club.*
`,
}
