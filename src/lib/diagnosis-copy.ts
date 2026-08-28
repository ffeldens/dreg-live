/**
 * Textos de diagnostico por etapa-gargalo (PRD Anexo A).
 * Usados no resultado individual (/resultado/[id]) e no e-mail.
 */

import type { Stage } from './questions'

export interface DiagnosisCopy {
  title: string
  paragraph: string
  recommendations: [string, string, string]
}

export const DIAGNOSIS_COPY: Record<Stage, DiagnosisCopy> = {
  D: {
    title: 'Desenhar',
    paragraph:
      'Sua operação está executando sem planta. O time até se esforça, mas cada um vende de um jeito, o ICP é intuição e a geração de demanda depende de sorte ou indicação. O resultado é volume inconstante e previsão impossível.',
    recommendations: [
      'Documentar o ICP a partir dos seus 10 melhores clientes.',
      'Desenhar as etapas do funil com critério objetivo de passagem.',
      'Definir uma cadência de prospecção escrita.',
    ],
  },
  R: {
    title: 'Recrutar',
    paragraph:
      'Você tem arquitetura, mas as pessoas certas não estão nos lugares certos. Contratações por urgência custam caro duas vezes: no salário pago e na receita que não veio.',
    recommendations: [
      'Escrever o perfil técnico e cultural de cada função.',
      'Padronizar a entrevista com casos práticos.',
      'Medir o tempo de rampa e o custo real de uma saída.',
    ],
  },
  E: {
    title: 'Educar',
    paragraph:
      'O time sabe o que fazer, mas não sabe como fazer bem. Treinamento aqui é evento, não sistema — e comportamento não muda com palestra.',
    recommendations: [
      'Montar um onboarding de 30/60/90 dias com marcos verificáveis.',
      'Instituir prática recorrente (role-play e revisão de call gravada).',
      'Atacar as 5 objeções que mais derrubam suas propostas.',
    ],
  },
  G: {
    title: 'Gerenciar',
    paragraph:
      'Tudo existe, mas ninguém segura o volante. Sem rituais e sem números confiáveis, a gestão vira cobrança no fim do mês e o forecast vira palpite.',
    recommendations: [
      'Fixar a cadência de rituais (1:1 semanal, pipeline semanal, forecast mensal).',
      'Definir 5 indicadores por etapa do funil.',
      'Tornar o CRM a única fonte de verdade — o que não está lá, não existe.',
    ],
  },
}

export const FULL_DIAGNOSIS_URL = 'https://salesclub.com.br/servicos/diagnostico-comercial'
