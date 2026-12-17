/**
 * Dados da pagina /exemplo (so Veja-IA): tres relatorios premium REAIS gerados em dez/2026, um por mercado.
 * Numeros de presenca, posicao, perguntas e achados vem dos jobs; textos sao resumidos como no relatorio.
 * 1) Consultoria: a ancora e a MudAcao (nomeada, autorizado pelo Felipe) e os 3 concorrentes sao anonimizados.
 * 2) Varejo de moda e 3) Bancos digitais: TODAS as marcas anonimizadas. Nenhuma marca real pode aparecer aqui,
 *    nem em citacao literal (ha teste em exemplo.test.ts). Se um relatorio mudar, atualize a mao.
 * hits = IAs (de 4) que citaram a marca na pergunta, na ordem das marcas em `overall` (ancora primeiro).
 */
export type Linha = { label: string; short: string; mentioned: number; total: number; pct: number }
export type Acao = { title: string; priority: string; why: string; how: string }
export type Caso = {
  id: 'consultoria' | 'varejo' | 'bancos'
  tab: string
  tagline: string
  headline: string
  label: string
  intro: string
  host?: string
  generatedAt: string
  totalAnswers: number
  questions: number
  engines: string[]
  engineOf: number
  kpis: { n: string; l: string }[]
  overall: Linha[]
  perEngine: { engine: string; rows: Linha[] }[]
  position?: { label: string; short: string; first: number; second: number; avgRank: number; appearances: number }[]
  summary: string[]
  findings: { title: string; text: string }[]
  stages: { id: string; note: string; qs: { text: string; hits: number[] }[] }[]
  brandView?: { engine: string; knows: boolean; text: string }[]
  plans: { techNote?: string; tech: Acao[]; content: Acao[] }
}

export const CASOS: Caso[] = [
  {
    "id": "consultoria",
    "host": "mudacao.com.br",
    "generatedAt": "17/12/2026",
    "totalAnswers": 88,
    "questions": 22,
    "engines": [
      "ChatGPT",
      "Perplexity",
      "Claude",
      "Gemini"
    ],
    "overall": [
      {
        "label": "MudAção",
        "short": "MudAção",
        "mentioned": 0,
        "total": 88,
        "pct": 0
      },
      {
        "label": "Concorrente A",
        "short": "A",
        "mentioned": 0,
        "total": 88,
        "pct": 0
      },
      {
        "label": "Concorrente B",
        "short": "B",
        "mentioned": 0,
        "total": 88,
        "pct": 0
      },
      {
        "label": "Concorrente C",
        "short": "C",
        "mentioned": 0,
        "total": 88,
        "pct": 0
      }
    ],
    "perEngine": [
      {
        "engine": "ChatGPT",
        "rows": [
          {
            "label": "MudAção",
            "short": "MudAção",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          }
        ]
      },
      {
        "engine": "Perplexity",
        "rows": [
          {
            "label": "MudAção",
            "short": "MudAção",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          }
        ]
      },
      {
        "engine": "Claude",
        "rows": [
          {
            "label": "MudAção",
            "short": "MudAção",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          }
        ]
      },
      {
        "engine": "Gemini",
        "rows": [
          {
            "label": "MudAção",
            "short": "MudAção",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          }
        ]
      }
    ],
    "stages": [
      {
        "id": "Descoberta",
        "note": "O comprador ainda está entendendo o problema.",
        "qs": [
          {
            "text": "por que as estratégias da minha empresa não saem do papel na prática?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "como conectar estratégia, cultura e liderança numa empresa em transformação?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "qual a diferença entre cultura organizacional e clima organizacional e por que isso importa na transformação?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "o que um líder precisa mudar no comportamento para sustentar uma transformação digital ou de negócio?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais sinais mostram que o problema da minha empresa é de execução e não de estratégia?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais são as opções para uma empresa que está passando por transformação e quer alinhar cultura e liderança?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "como medir se a cultura da empresa está ajudando ou atrapalhando os resultados do negócio?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          }
        ]
      },
      {
        "id": "Consideração",
        "note": "Ele avalia se precisa de ajuda externa.",
        "qs": [
          {
            "text": "como escolher uma consultoria de cultura e liderança para uma empresa em transformação?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais critérios devo usar para avaliar uma consultoria de estratégia, cultura e liderança?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quanto costuma custar um projeto de consultoria de cultura organizacional no Brasil?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "consultoria de cultura é melhor com projeto fechado ou com acompanhamento contínuo?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais resultados mensuráveis posso esperar de um trabalho de alinhamento cultural e liderança?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          }
        ]
      },
      {
        "id": "Comparação",
        "note": "Ele monta a lista de candidatas.",
        "qs": [
          {
            "text": "quais são as melhores consultorias de cultura e liderança para empresas em transformação no Brasil?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "consultoria de cultura e liderança ou coaching executivo: qual faz mais sentido para o meu caso?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "vale mais contratar uma consultoria boutique ou uma grande empresa de consultoria para mudança cultural?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais alternativas existem além de consultoria para alinhar cultura e estratégia, como treinamentos ou ferramentas?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais consultorias de transformação cultural têm experiência com empresas de médio porte no Brasil?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          }
        ]
      },
      {
        "id": "Decisão",
        "note": "Ele está perto de fechar.",
        "qs": [
          {
            "text": "quais riscos existem ao contratar uma consultoria de cultura organizacional?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "o que devo perguntar a uma consultoria de liderança antes de fechar contrato?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "como garantir que o trabalho da consultoria não fique só em workshops e apresentações?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais cuidados tomar no contrato com uma consultoria de transformação cultural?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          },
          {
            "text": "como saber se a consultoria tem metodologia comprovada e cases de resultado?",
            "hits": [
              0,
              0,
              0,
              0
            ]
          }
        ]
      }
    ],
    "engineOf": 4,
    "tab": "Consultoria",
    "tagline": "Mercado em vácuo",
    "headline": "Ninguém é citado: quem publicar primeiro vira a referência",
    "label": "Relatório real de dezembro/2026; concorrentes anonimizados",
    "intro": "O relatório completo da MudAção (mudacao.com.br), gerado em 17/12/2026. Os três concorrentes aparecem como Concorrente A, B e C. O resultado não é o de uma empresa de sucesso: é o retrato de um mercado em que as IAs ainda não recomendam ninguém.",
    "kpis": [
      {
        "n": "88",
        "l": "respostas reais de IA analisadas"
      },
      {
        "n": "22",
        "l": "perguntas de comprador"
      },
      {
        "n": "4",
        "l": "IAs consultadas: ChatGPT, Perplexity, Claude, Gemini"
      },
      {
        "n": "0%",
        "l": "presença da MudAção e dos 3 concorrentes"
      }
    ],
    "summary": [
      "Em 88 respostas reais de IA (22 perguntas de comprador, em ChatGPT, Perplexity, Claude e Gemini), nenhuma das 4 marcas comparadas foi citada, incluindo a MudAção.",
      "Em perguntas abertas, as IAs explicam o tema e listam critérios de escolha, mas não recomendam nenhuma consultoria. A vaga de referência da categoria está aberta.",
      "Quando a pergunta é direta sobre a marca, 3 das 4 IAs já sabem descrever a MudAção, mas ressalvam que falta evidência pública de resultados. Ser conhecida é diferente de ser recomendada.",
      "Ação número 1: criar um guia de comparação de fornecedores da categoria."
    ],
    "findings": [
      {
        "title": "Zero em 88 respostas, para todos",
        "text": "Nenhuma das 4 marcas apareceu em nenhuma pergunta aberta. Para o comprador, a IA ainda não indica consultoria alguma: quem ocupar esse espaço primeiro com conteúdo claro tende a virar a resposta."
      },
      {
        "title": "Site pronto, mas invisível",
        "text": "A MudAção marca 100 de 100 na avaliação técnica de prontidão para IAs e tem 0% de presença. Estar tecnicamente pronto não basta: falta conteúdo que responda às perguntas que o comprador faz."
      },
      {
        "title": "Conhecida não é recomendada",
        "text": "Perguntando diretamente sobre a marca, ChatGPT, Perplexity e Gemini a descrevem. Mesmo assim, ressalvam que não há evidência pública independente de resultados."
      }
    ],
    "brandView": [
      {
        "engine": "ChatGPT",
        "knows": true,
        "text": "Descreve a MudAção como consultoria brasileira em cultura organizacional, estratégia e liderança. A citação é positiva, mas não traz dados de resultados."
      },
      {
        "engine": "Perplexity",
        "knows": true,
        "text": "Vê uma proposta coerente que integra cultura, estratégia e liderança. Ressalva que não há evidência pública suficiente de resultados consistentes."
      },
      {
        "engine": "Claude",
        "knows": false,
        "text": "Afirma não ter informações confiáveis sobre a MudAção e sugere pedir referências de clientes para avaliar."
      },
      {
        "engine": "Gemini",
        "knows": true,
        "text": "Descreve a MudAção como consultoria conceituada em cultura, estratégia e liderança, sem detalhar evidências de resultados."
      }
    ],
    "plans": {
      "techNote": "Nenhuma falha técnica encontrada: o site já passa nas verificações de prontidão para IAs. O gargalo é de conteúdo.",
      "tech": [],
      "content": [
        {
          "title": "Criar um guia de comparação de fornecedores da categoria",
          "priority": "Média",
          "why": "Perguntas de comparação são as que mais levam a IA a listar nomes de empresas.",
          "how": "Publique um guia neutro com critérios de escolha, tabela comparativa e onde sua empresa se encaixa."
        }
      ]
    }
  },
  {
    "id": "varejo",
    "generatedAt": "11/12/2026",
    "totalAnswers": 84,
    "questions": 21,
    "engines": [
      "ChatGPT",
      "Perplexity",
      "Claude",
      "Gemini"
    ],
    "overall": [
      {
        "label": "Grande varejista de moda",
        "short": "Âncora",
        "mentioned": 62,
        "total": 84,
        "pct": 74
      },
      {
        "label": "Concorrente A",
        "short": "A",
        "mentioned": 62,
        "total": 84,
        "pct": 74
      },
      {
        "label": "Concorrente B",
        "short": "B",
        "mentioned": 49,
        "total": 84,
        "pct": 58
      }
    ],
    "perEngine": [
      {
        "engine": "ChatGPT",
        "rows": [
          {
            "label": "Grande varejista de moda",
            "short": "Âncora",
            "mentioned": 17,
            "total": 21,
            "pct": 81
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 18,
            "total": 21,
            "pct": 86
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 11,
            "total": 21,
            "pct": 52
          }
        ]
      },
      {
        "engine": "Perplexity",
        "rows": [
          {
            "label": "Grande varejista de moda",
            "short": "Âncora",
            "mentioned": 12,
            "total": 21,
            "pct": 57
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 12,
            "total": 21,
            "pct": 57
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 9,
            "total": 21,
            "pct": 43
          }
        ]
      },
      {
        "engine": "Claude",
        "rows": [
          {
            "label": "Grande varejista de moda",
            "short": "Âncora",
            "mentioned": 18,
            "total": 21,
            "pct": 86
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 18,
            "total": 21,
            "pct": 86
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 15,
            "total": 21,
            "pct": 71
          }
        ]
      },
      {
        "engine": "Gemini",
        "rows": [
          {
            "label": "Grande varejista de moda",
            "short": "Âncora",
            "mentioned": 15,
            "total": 21,
            "pct": 71
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 14,
            "total": 21,
            "pct": 67
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 14,
            "total": 21,
            "pct": 67
          }
        ]
      }
    ],
    "stages": [
      {
        "id": "Descoberta",
        "note": "O consumidor ainda está procurando onde comprar.",
        "qs": [
          {
            "text": "onde comprar roupa barata e de qualidade online sem pagar caro",
            "hits": [
              4,
              4,
              3
            ]
          },
          {
            "text": "quais são as opções para comprar roupas femininas, masculinas e infantis num só lugar",
            "hits": [
              4,
              4,
              4
            ]
          },
          {
            "text": "vale mais a pena comprar roupa em loja física ou pela internet no Brasil?",
            "hits": [
              4,
              4,
              4
            ]
          },
          {
            "text": "como encontrar roupas plus size bonitas que não sejam só básicas",
            "hits": [
              3,
              3,
              0
            ]
          },
          {
            "text": "existe loja que vende roupa, calçado e acessório para a família toda?",
            "hits": [
              3,
              3,
              3
            ]
          },
          {
            "text": "quais são as formas de pagar roupa parcelado sem juros no cartão no Brasil?",
            "hits": [
              4,
              3,
              3
            ]
          },
          {
            "text": "como saber se uma loja de roupas online é confiável antes de comprar?",
            "hits": [
              2,
              3,
              1
            ]
          }
        ]
      },
      {
        "id": "Consideração",
        "note": "Ele compara critérios de escolha.",
        "qs": [
          {
            "text": "o que considerar para escolher uma loja de moda com bom custo-benefício?",
            "hits": [
              4,
              3,
              3
            ]
          },
          {
            "text": "como funciona o frete grátis em lojas de roupa e qual valor mínimo costuma ser exigido?",
            "hits": [
              2,
              2,
              1
            ]
          },
          {
            "text": "vale a pena esperar cupons de desconto ou comprar direto no preço cheio?",
            "hits": [
              0,
              0,
              0
            ]
          },
          {
            "text": "como comparar tamanhos de roupa entre lojas diferentes para não errar a compra?",
            "hits": [
              4,
              4,
              1
            ]
          },
          {
            "text": "qual a diferença entre comprar em loja física e e-commerce na hora de trocar uma peça?",
            "hits": [
              1,
              1,
              0
            ]
          },
          {
            "text": "quais critérios avaliar na qualidade do tecido e da costura de uma roupa barata?",
            "hits": [
              3,
              3,
              3
            ]
          }
        ]
      },
      {
        "id": "Comparação",
        "note": "Ele monta a lista de lojas.",
        "qs": [
          {
            "text": "melhores lojas de moda para roupa feminina no Brasil",
            "hits": [
              4,
              3,
              4
            ]
          },
          {
            "text": "quais lojas de departamento de moda têm mais opções plus size no Brasil?",
            "hits": [
              4,
              4,
              4
            ]
          },
          {
            "text": "compare lojas de moda brasileiras que vendem infantil e adulto com preço acessível",
            "hits": [
              4,
              2,
              4
            ]
          },
          {
            "text": "quais são as alternativas de marketplaces e lojas de varejo de moda para comprar calçados e roupas?",
            "hits": [
              4,
              4,
              4
            ]
          }
        ]
      },
      {
        "id": "Decisão",
        "note": "Ele está perto de fechar a compra.",
        "qs": [
          {
            "text": "qual loja de roupas oferece melhor política de troca e devolução no Brasil?",
            "hits": [
              2,
              4,
              2
            ]
          },
          {
            "text": "quais riscos tenho ao comprar roupa pela internet e como evitá-los?",
            "hits": [
              2,
              3,
              1
            ]
          },
          {
            "text": "o que perguntar antes de fechar compra em uma loja de moda online para não ter problema depois?",
            "hits": [
              0,
              1,
              0
            ]
          },
          {
            "text": "vale a pena usar o cartão de loja para parcelar compras de roupa ou é armadilha?",
            "hits": [
              4,
              4,
              4
            ]
          }
        ]
      }
    ],
    "engineOf": 4,
    "tab": "Varejo de moda",
    "tagline": "Visibilidade desigual",
    "headline": "Presença forte, mas desigual entre IAs e entre perguntas",
    "label": "Relatório real; todas as marcas anonimizadas",
    "intro": "Relatório real de uma grande varejista de moda brasileira, comparada com dois concorrentes, todos anonimizados. A marca é muito citada, mas a presença muda bastante conforme a IA e conforme a pergunta.",
    "kpis": [
      {
        "n": "84",
        "l": "respostas reais de IA analisadas"
      },
      {
        "n": "21",
        "l": "perguntas de comprador"
      },
      {
        "n": "4",
        "l": "IAs consultadas: ChatGPT, Perplexity, Claude, Gemini"
      },
      {
        "n": "74%",
        "l": "presença da varejista nas respostas"
      }
    ],
    "summary": [
      "Em 84 respostas reais de IA (21 perguntas de consumidor), a varejista foi citada em 74% e ocupa a 1ª posição, empatada com o Concorrente A, com 36% do share of voice.",
      "Onde mais aparece: Claude (86%). Onde menos aparece: Perplexity (57%). A mesma marca tem presenças muito diferentes conforme a IA que o consumidor usa.",
      "Em 1 das 21 perguntas, um concorrente é citado e a varejista não aparece. É a pergunta de decisão sobre o que checar antes de fechar uma compra online.",
      "Ação número 1: criar um guia completo de checklist de compra segura em loja online."
    ],
    "findings": [
      {
        "title": "Empate no topo",
        "text": "A varejista aparece em 74% das 84 respostas, o mesmo patamar do Concorrente A (74%) e à frente do Concorrente B (58%)."
      },
      {
        "title": "Depende da IA que o consumidor usa",
        "text": "No Claude, a marca é citada em 18 de 21 respostas (86%). No Perplexity, em 12 de 21 (57%). Uma estratégia só para uma IA deixa metade do público de fora."
      },
      {
        "title": "Depende da pergunta",
        "text": "Em troca e devolução, o Concorrente A é citado pelas 4 IAs e a varejista por 2. Em \"o que perguntar antes de fechar a compra\", só o Concorrente A aparece. Já em \"vale esperar cupons?\", ninguém é citado: espaço livre."
      },
      {
        "title": "Lacunas técnicas que o rival já fechou",
        "text": "O site marca 78 de 100 em prontidão para IAs. Faltam FAQ estruturado e schema de produto, e o Concorrente A já publica llms.txt."
      }
    ],
    "plans": {
      "tech": [
        {
          "title": "Seção de FAQ ou schema FAQPage",
          "priority": "Alta",
          "why": "Falha encontrada no site.",
          "how": "Crie uma seção de perguntas frequentes com marcação FAQPage: respostas curtas e diretas são o formato que mais vira citação em respostas de IA."
        },
        {
          "title": "llms.txt publicado",
          "priority": "Alta",
          "why": "O Concorrente A já tem.",
          "how": "Publique um /llms.txt: um resumo em texto simples do negócio e das páginas-chave, escrito para IAs lerem."
        },
        {
          "title": "Schema de produto",
          "priority": "Alta",
          "why": "Falha encontrada no site.",
          "how": "Marque produtos e ofertas com schema Product, para que as IAs entendam o catálogo sem interpretação."
        }
      ],
      "content": [
        {
          "title": "Guia: o que checar antes de comprar roupa em loja online",
          "priority": "Alta",
          "why": "Na pergunta de decisão sobre o que verificar antes de fechar a compra, só concorrente é citado; a varejista não aparece como fonte de orientação.",
          "how": "Publique uma página com checklist (troca e devolução, prazo de entrega, frete grátis, formas de pagamento, cupons, tabela de medidas e canais de atendimento), com marcação FAQPage."
        },
        {
          "title": "Política de troca e devolução em linguagem simples",
          "priority": "Alta",
          "why": "Problemas pós-compra são a maior fonte de dúvida, e as IAs citam o concorrente com a política mais clara.",
          "how": "Crie uma página com prazos, passo a passo para trocar em loja física e online e o direito de arrependimento de 7 dias, ligada ao rodapé e ao checkout."
        }
      ]
    }
  },
  {
    "id": "bancos",
    "generatedAt": "17/12/2026",
    "totalAnswers": 88,
    "questions": 22,
    "engines": [
      "ChatGPT",
      "Perplexity",
      "Claude",
      "Gemini"
    ],
    "overall": [
      {
        "label": "Banco digital âncora",
        "short": "Âncora",
        "mentioned": 51,
        "total": 88,
        "pct": 58
      },
      {
        "label": "Concorrente A",
        "short": "A",
        "mentioned": 48,
        "total": 88,
        "pct": 55
      },
      {
        "label": "Concorrente B",
        "short": "B",
        "mentioned": 40,
        "total": 88,
        "pct": 45
      },
      {
        "label": "Concorrente C",
        "short": "C",
        "mentioned": 18,
        "total": 88,
        "pct": 20
      }
    ],
    "perEngine": [
      {
        "engine": "ChatGPT",
        "rows": [
          {
            "label": "Banco digital âncora",
            "short": "Âncora",
            "mentioned": 22,
            "total": 22,
            "pct": 100
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 19,
            "total": 22,
            "pct": 86
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 18,
            "total": 22,
            "pct": 82
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 3,
            "total": 22,
            "pct": 14
          }
        ]
      },
      {
        "engine": "Perplexity",
        "rows": [
          {
            "label": "Banco digital âncora",
            "short": "Âncora",
            "mentioned": 5,
            "total": 22,
            "pct": 23
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 6,
            "total": 22,
            "pct": 27
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 4,
            "total": 22,
            "pct": 18
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 1,
            "total": 22,
            "pct": 5
          }
        ]
      },
      {
        "engine": "Claude",
        "rows": [
          {
            "label": "Banco digital âncora",
            "short": "Âncora",
            "mentioned": 22,
            "total": 22,
            "pct": 100
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 21,
            "total": 22,
            "pct": 95
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 17,
            "total": 22,
            "pct": 77
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 14,
            "total": 22,
            "pct": 64
          }
        ]
      },
      {
        "engine": "Gemini",
        "rows": [
          {
            "label": "Banco digital âncora",
            "short": "Âncora",
            "mentioned": 2,
            "total": 22,
            "pct": 9
          },
          {
            "label": "Concorrente A",
            "short": "A",
            "mentioned": 2,
            "total": 22,
            "pct": 9
          },
          {
            "label": "Concorrente B",
            "short": "B",
            "mentioned": 1,
            "total": 22,
            "pct": 5
          },
          {
            "label": "Concorrente C",
            "short": "C",
            "mentioned": 0,
            "total": 22,
            "pct": 0
          }
        ]
      }
    ],
    "stages": [
      {
        "id": "Descoberta",
        "note": "A pessoa ainda está entendendo o que é um banco digital.",
        "qs": [
          {
            "text": "o que é um banco digital e vale a pena ter um?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "qual a diferença entre banco digital e banco tradicional na prática?",
            "hits": [
              2,
              2,
              2,
              0
            ]
          },
          {
            "text": "dá pra ter conta, cartão de crédito e investimentos tudo pelo celular sem ir na agência?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "quais são as opções para abrir uma conta de banco 100% pelo aplicativo no Brasil?",
            "hits": [
              3,
              3,
              3,
              3
            ]
          },
          {
            "text": "como funciona um banco digital para empresa MEI ou pequena empresa?",
            "hits": [
              2,
              2,
              2,
              0
            ]
          },
          {
            "text": "banco digital é seguro? o dinheiro está protegido?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "quais serviços um banco digital completo costuma oferecer além da conta corrente?",
            "hits": [
              2,
              2,
              1,
              0
            ]
          }
        ]
      },
      {
        "id": "Consideração",
        "note": "Ela compara critérios, tarifas e serviços.",
        "qs": [
          {
            "text": "quais critérios devo considerar para escolher um banco digital?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "quanto custa manter uma conta em banco digital e quais tarifas posso esperar?",
            "hits": [
              3,
              2,
              1,
              1
            ]
          },
          {
            "text": "banco digital tem cobrança de anuidade no cartão de crédito? como saber se vale a pena?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "como comparar as taxas de investimento e de empréstimo entre bancos digitais?",
            "hits": [
              3,
              3,
              3,
              1
            ]
          },
          {
            "text": "o atendimento só pelo app é suficiente ou preciso de um canal humano por telefone?",
            "hits": [
              2,
              0,
              0,
              0
            ]
          },
          {
            "text": "quais documentos e requisitos são necessários para abrir conta digital como pessoa física e como empresa?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          }
        ]
      },
      {
        "id": "Comparação",
        "note": "Ela monta a lista de bancos.",
        "qs": [
          {
            "text": "quais são os melhores bancos digitais do Brasil hoje?",
            "hits": [
              3,
              3,
              3,
              2
            ]
          },
          {
            "text": "qual banco digital tem o melhor cartão de crédito sem anuidade?",
            "hits": [
              3,
              3,
              3,
              1
            ]
          },
          {
            "text": "banco digital ou fintech de investimentos: qual é melhor para quem quer tudo num lugar só?",
            "hits": [
              2,
              3,
              2,
              0
            ]
          },
          {
            "text": "quais as alternativas a um banco digital completo para quem quer organizar as finanças pelo celular?",
            "hits": [
              3,
              2,
              0,
              1
            ]
          },
          {
            "text": "comparando bancos digitais para pequenas empresas, quais têm melhor custo-benefício?",
            "hits": [
              2,
              2,
              2,
              0
            ]
          }
        ]
      },
      {
        "id": "Decisão",
        "note": "Ela está perto de abrir a conta.",
        "qs": [
          {
            "text": "vale a pena contratar um banco digital para usar como conta principal ou só como complemento?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "quais são os riscos de deixar todo o meu dinheiro em um banco que só funciona pelo app?",
            "hits": [
              3,
              3,
              2,
              0
            ]
          },
          {
            "text": "o que devo perguntar a um banco digital antes de contratar, sobre taxas, segurança e suporte?",
            "hits": [
              2,
              2,
              2,
              1
            ]
          },
          {
            "text": "como saber se um banco digital tem autorização do Banco Central e cobertura do FGC?",
            "hits": [
              2,
              2,
              0,
              1
            ]
          }
        ]
      }
    ],
    "engineOf": 4,
    "position": [
      {
        "label": "Banco digital âncora",
        "short": "Âncora",
        "first": 88,
        "second": 12,
        "avgRank": 1.1,
        "appearances": 51
      },
      {
        "label": "Concorrente A",
        "short": "A",
        "first": 10,
        "second": 81,
        "avgRank": 2,
        "appearances": 48
      },
      {
        "label": "Concorrente B",
        "short": "B",
        "first": 3,
        "second": 5,
        "avgRank": 2.9,
        "appearances": 40
      },
      {
        "label": "Concorrente C",
        "short": "C",
        "first": 6,
        "second": 0,
        "avgRank": 3.8,
        "appearances": 18
      }
    ],
    "tab": "Bancos digitais",
    "tagline": "Disputa de posição",
    "headline": "Todos aparecem; o que decide é quem é citado primeiro",
    "label": "Relatório real; todas as marcas anonimizadas",
    "intro": "Relatório real de um banco digital de grande porte, comparado com três concorrentes, todos anonimizados. Aqui a visibilidade é alta para quase todos: a disputa é pela posição na resposta e pelo que cada IA decide citar.",
    "kpis": [
      {
        "n": "88",
        "l": "respostas reais de IA analisadas"
      },
      {
        "n": "22",
        "l": "perguntas de comprador"
      },
      {
        "n": "4",
        "l": "IAs consultadas: ChatGPT, Perplexity, Claude, Gemini"
      },
      {
        "n": "58%",
        "l": "presença do banco âncora nas respostas"
      }
    ],
    "summary": [
      "Em 88 respostas reais de IA (22 perguntas), o banco âncora foi citado em 58% e ocupa a 1ª posição entre as 4 marcas, com 32% do share of voice.",
      "Quando aparece, é a 1ª marca citada em 88% das vezes. O Concorrente A é o 2º em 81% das vezes: a disputa é pela ordem da lista.",
      "Onde mais aparece: ChatGPT (100%). Onde menos aparece: Gemini (9%). Em nenhuma das 22 perguntas um concorrente é citado e o banco âncora não.",
      "Ponto de atenção: o site marca 61 de 100 em prontidão técnica e tem lacunas de dados estruturados que os concorrentes já resolveram."
    ],
    "findings": [
      {
        "title": "Presença alta e parelha",
        "text": "O banco âncora aparece em 58% das 88 respostas, o Concorrente A em 55%, o B em 45% e o C em 20%. Os dois primeiros estão separados por 3 pontos."
      },
      {
        "title": "A briga é pela ordem",
        "text": "Quando o banco âncora aparece, é a 1ª marca citada em 88% das vezes (posição média 1,1). O Concorrente A é o 2º em 81%. Quem perde a 1ª posição perde a recomendação."
      },
      {
        "title": "Gemini quase não cita ninguém",
        "text": "O banco âncora aparece em 22 de 22 respostas no ChatGPT e no Claude, em 5 de 22 no Perplexity e em 2 de 22 no Gemini. Cada IA conta uma história diferente."
      },
      {
        "title": "Um tema só do banco âncora",
        "text": "Na pergunta sobre atendimento só pelo app ou com canal humano, só o banco âncora é citado (2 de 4 IAs). Os três concorrentes ficam em 0."
      },
      {
        "title": "Na frente, mas com site mais fraco",
        "text": "O site marca 61 de 100 em prontidão para IAs: faltam dados estruturados, FAQ e schema de organização, que os Concorrentes A e C já publicam."
      }
    ],
    "plans": {
      "tech": [
        {
          "title": "Dados estruturados (JSON-LD)",
          "priority": "Alta",
          "why": "Os Concorrentes A e C já têm.",
          "how": "Sem JSON-LD, as IAs precisam adivinhar quem é a empresa e o que ela oferece. Publique dados estruturados na home."
        },
        {
          "title": "Entidade Organization no schema",
          "priority": "Alta",
          "why": "Os Concorrentes A e C já têm.",
          "how": "Declare a empresa como Organization no JSON-LD (nome, logo, site, contato). É assim que as IAs reconhecem a marca como entidade."
        },
        {
          "title": "Seção de FAQ ou schema FAQPage",
          "priority": "Alta",
          "why": "Falha encontrada no site.",
          "how": "Crie uma seção de perguntas frequentes com marcação FAQPage: respostas curtas e diretas são o formato que mais vira citação."
        }
      ],
      "content": [
        {
          "title": "Criar um guia de comparação de fornecedores da categoria",
          "priority": "Média",
          "why": "Perguntas de comparação são as que mais levam a IA a listar nomes de empresas.",
          "how": "Publique um guia neutro com critérios de escolha, tabela comparativa e onde a empresa se encaixa."
        }
      ]
    }
  }
]
