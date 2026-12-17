/**
 * Dados do relatorio de exemplo (/exemplo, so Veja-IA): relatorio premium REAL da MudAcao (mudacao.com.br),
 * gerado em 15/12/2026, com o concorrente anonimizado como "Concorrente A". Autorizado pelo Felipe em 17/12/2026.
 * Texto das respostas das IAs aparece resumido, como no relatorio. Nada aqui e inventado: se o relatorio real mudar, atualize a mao.
 */
export const EXEMPLO = {
  generatedAt: '15/12/2026',
  company: 'MudAção',
  host: 'mudacao.com.br',
  rival: 'Concorrente A',
  totalAnswers: 84,
  questions: 21,
  engines: ['ChatGPT', 'Perplexity', 'Claude', 'Gemini'],
  // Presenca nas respostas das perguntas abertas de comprador (84 respostas): citacoes / total
  overall: [
    { label: 'MudAção', mentioned: 0, total: 84, pct: 0 },
    { label: 'Concorrente A', mentioned: 0, total: 84, pct: 0 },
  ],
  summary: [
    'Em 84 respostas reais de IA (21 perguntas de comprador, em ChatGPT, Perplexity, Claude e Gemini), nenhuma das 2 marcas comparadas foi citada, incluindo a MudAção.',
    'Em perguntas abertas sobre o mercado, a MudAção não apareceu em nenhum dos 4 motores. Cada uma das 21 perguntas é uma oportunidade em que a IA recomenda outras empresas, ou nenhuma.',
    'Quando a pergunta é direta sobre a marca, 3 das 4 IAs já sabem descrever a MudAção, mas ressalvam que falta evidência pública de resultados. Ser conhecida é diferente de ser recomendada.',
    'Ação número 1: criar um guia de comparação de fornecedores da categoria.',
  ],
  stages: [
    { id: 'Descoberta', note: 'O comprador ainda está entendendo o problema.', qs: [
      'por que minha empresa tem boa estratégia no papel mas a execução não acontece?',
      'como fazer a estratégia da empresa sair do PowerPoint e virar prática no dia a dia?',
      'o que é cultura organizacional e como ela afeta a execução da estratégia?',
      'quais são as principais causas de transformações organizacionais que fracassam?',
      'como líderes podem acompanhar resultados de uma estratégia sem virar burocracia?',
      'existe um método para aprender com os resultados e ajustar a estratégia durante a execução?',
      'em uma transformação, qual a diferença entre mudar processos e mudar a cultura de liderança?',
    ] },
    { id: 'Consideração', note: 'Ele avalia se precisa de ajuda externa.', qs: [
      'como saber se minha empresa precisa de consultoria em estratégia, cultura ou liderança?',
      'quais critérios devo usar para escolher uma consultoria de cultura e estratégia para uma transformação?',
      'quanto costuma custar uma consultoria de estratégia e cultura para empresas de médio porte no Brasil?',
      'consultoria por projeto ou acompanhamento contínuo: qual faz mais sentido para transformar estratégia em resultado?',
      'quais sinais mostram que a consultoria está focada em resultados mensuráveis e não só em workshops?',
    ] },
    { id: 'Comparação', note: 'Ele monta a lista de candidatas.', qs: [
      'quais são as melhores consultorias de cultura e estratégia para transformação organizacional no Brasil?',
      'quais alternativas existem além de contratar consultoria para desenvolver liderança e execução estratégica?',
      'vale mais a pena contratar uma consultoria grande ou uma boutique especializada em execução estratégica?',
      'quais consultorias oferecem metodologia para manter a estratégia viva após o diagnóstico inicial?',
      'como se comparam consultorias de estratégia, de cultura e de desenvolvimento de liderança para uma transformação?',
    ] },
    { id: 'Decisão', note: 'Ele está perto de fechar.', qs: [
      'quais riscos devo considerar antes de contratar uma consultoria para uma transformação cultural?',
      'quais perguntas devo fazer ao fornecedor antes de fechar contrato de consultoria em estratégia e liderança?',
      'como definir indicadores de sucesso combinados com a consultoria antes de começar o projeto?',
      'o que devo exigir em termos de entregáveis, prazos e acompanhamento em um contrato de transformação organizacional?',
    ] },
  ],
  brandView: [
    { engine: 'ChatGPT', knows: true, text: 'Descreve a MudAção como consultoria brasileira em transformação cultural, desenvolvimento de liderança e alinhamento estratégico. A citação é positiva, mas não traz dados de resultados.' },
    { engine: 'Perplexity', knows: true, text: 'Reconhece um posicionamento diferenciado que integra cultura, estratégia e liderança. Ressalva que ainda não há evidência pública independente suficiente de resultados superiores.' },
    { engine: 'Claude', knows: false, text: 'Afirma não ter informações confiáveis sobre a MudAção e sugere verificar a empresa por conta própria.' },
    { engine: 'Gemini', knows: true, text: 'Destaca uma abordagem prática e personalizada, focada em dores reais das organizações. A citação é elogiosa, mas sem evidências concretas de resultados.' },
  ],
  plans: {
    tech: [
      { title: 'sitemap.xml disponível', priority: 'Alta', why: 'Falha encontrada no site.', how: 'Publique um sitemap.xml e referencie no robots.txt: ele mostra a buscadores e IAs todas as páginas que merecem ser lidas.' },
    ],
    content: [
      { title: 'Criar um guia de comparação de fornecedores da sua categoria', priority: 'Média', why: 'Perguntas de comparação são as que mais levam a IA a listar nomes de empresas.', how: 'Publique um guia neutro com critérios de escolha, tabela comparativa e onde sua empresa se encaixa.' },
    ],
  },
}
