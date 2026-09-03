import { z } from 'zod'
import { QUESTION_IDS, OPEN_QUESTION } from './questions'

/** Valida 10-11 digitos numericos (com ou sem mascara ja removida). */
const whatsappRegex = /^\d{10,11}$/

export const answersSchema = z
  .record(z.string(), z.number().int().min(1).max(5))
  .refine(
    (obj) => QUESTION_IDS.every((id) => typeof obj[id] === 'number'),
    { message: 'Todas as 10 perguntas sao obrigatorias.' },
  )

// Fluxo do formulario: 10 Likert -> aberta -> contato (whatsapp/email/
// LGPD). Nome, empresa e cargo sairam do formulario (ver
// supabase/migrations/0003_form_flow_contact_last.sql).
export const submitSchema = z.object({
  sessionSlug: z.string().min(1, 'Sessao obrigatoria.'),
  // Gerado no cliente ao concluir a 10a pergunta (ver /api/partial) e
  // reenviado em cada tentativa/etapa - permite ao servidor completar a
  // mesma linha em vez de criar outra (ver /api/submit e responses.client_id).
  clientId: z.string().uuid().optional(),
  email: z.string().trim().email('E-mail invalido.').max(200),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => whatsappRegex.test(v), 'WhatsApp invalido (informe DDD + numero).'),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'E preciso aceitar o uso dos dados.' }),
  }),
  answers: answersSchema,
  openAnswer: z
    .string()
    .trim()
    .min(OPEN_QUESTION.minLength, 'Escreva pelo menos alguns caracteres.')
    .max(OPEN_QUESTION.maxLength, 'Resposta muito longa.'),
})

export type SubmitInput = z.infer<typeof submitSchema>

// Linha parcial gravada assim que as 10 perguntas Likert sao concluidas -
// antes do contato, pra nao perder o questionario se a pessoa abandonar
// (ver /api/partial). openAnswer e opcional: a 1a chamada (fim do likert)
// ainda nao tem; a 2a (fim da aberta) atualiza a mesma linha por client_id.
export const partialSchema = z.object({
  sessionSlug: z.string().min(1, 'Sessao obrigatoria.'),
  clientId: z.string().uuid('client_id invalido.'),
  answers: answersSchema,
  openAnswer: z.string().trim().max(OPEN_QUESTION.maxLength, 'Resposta muito longa.').optional(),
})

export type PartialInput = z.infer<typeof partialSchema>
