/**
 * Questionario fechado do Diagnostico DREG (PRD secao 4.1).
 * Ordem fixa - nao randomizar. O telao depende de rotulos estaveis.
 */

export type Stage = 'D' | 'R' | 'E' | 'G'

export interface Question {
  id: string
  stage: Stage
  order: number
  statement: string
  shortLabel: string
}

export const STAGE_NAMES: Record<Stage, string> = {
  D: 'Desenhar',
  R: 'Recrutar',
  E: 'Educar',
  G: 'Gerenciar',
}

export const QUESTIONS: Question[] = [
  {
    id: 'd1_icp',
    stage: 'D',
    order: 1,
    statement:
      'Temos um Perfil de Cliente Ideal (ICP) documentado, e o time comercial inteiro sabe descrevê-lo sem hesitar.',
    shortLabel: 'ICP definido',
  },
  {
    id: 'd2_processo',
    stage: 'D',
    order: 2,
    statement:
      'Nosso processo de vendas está desenhado em etapas claras, com critérios objetivos para um negócio avançar de uma etapa para a outra.',
    shortLabel: 'Processo de vendas',
  },
  {
    id: 'd3_demanda',
    stage: 'D',
    order: 3,
    statement:
      'Geramos oportunidades de forma previsível: temos inbound e/ou outbound estruturados, com cadência definida de contatos e follow-ups.',
    shortLabel: 'Geração de demanda',
  },
  {
    id: 'r1_perfil',
    stage: 'R',
    order: 4,
    statement:
      'Temos o perfil técnico e cultural definido para cada função comercial, e contratamos com base nele — não pela urgência de preencher a vaga.',
    shortLabel: 'Perfil de contratação',
  },
  {
    id: 'r2_reposicao',
    stage: 'R',
    order: 5,
    statement:
      'Quando um vendedor sai, conseguimos repor e recuperar o patamar de receita sem que o time sinta um baque relevante.',
    shortLabel: 'Reposição e rampa',
  },
  {
    id: 'e1_onboarding',
    stage: 'E',
    order: 6,
    statement:
      'Um vendedor novo passa por um onboarding estruturado e chega à produtividade plena em um prazo que nós conhecemos e medimos.',
    shortLabel: 'Onboarding',
  },
  {
    id: 'e2_treinamento',
    stage: 'E',
    order: 7,
    statement:
      'O time passa por treinamento comercial recorrente, com prática e acompanhamento depois — não apenas eventos pontuais.',
    shortLabel: 'Treinamento contínuo',
  },
  {
    id: 'e3_negociacao',
    stage: 'E',
    order: 8,
    statement:
      'Nosso time sustenta valor na negociação e lida bem com objeções, sem depender de desconto para fechar.',
    shortLabel: 'Negociação e fechamento',
  },
  {
    id: 'g1_rituais',
    stage: 'G',
    order: 9,
    statement:
      'Temos rituais de gestão fixos — 1:1, reunião de pipeline, forecast — e eles acontecem mesmo na semana mais corrida.',
    shortLabel: 'Rituais de gestão',
  },
  {
    id: 'g2_indicadores',
    stage: 'G',
    order: 10,
    statement:
      'Acompanhamos indicadores por etapa do funil em um CRM confiável, e usamos esses números para decidir o que mudar.',
    shortLabel: 'Indicadores e CRM',
  },
]

export const QUESTION_IDS = QUESTIONS.map((q) => q.id) as readonly string[]

export const LIKERT_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Não é a nossa realidade',
  2: 'Existe de forma muito incipiente',
  3: 'Existe em parte, sem consistência',
  4: 'Está estruturado e funciona',
  5: 'É um ponto forte da operação',
}

export const OPEN_QUESTION = {
  prompt: 'Em uma frase: qual é hoje o maior gargalo da sua operação comercial?',
  placeholder:
    'Ex.: o time gera reunião mas não fecha; dependemos de indicação; o CRM não é usado...',
  minLength: 3,
  maxLength: 280,
}

export const ROLE_OPTIONS = [
  'Sócio/CEO',
  'Diretor Comercial',
  'Gerente/Coordenador',
  'Vendedor',
  'Outro',
] as const

export function questionsByStage(stage: Stage): Question[] {
  return QUESTIONS.filter((q) => q.stage === stage)
}
