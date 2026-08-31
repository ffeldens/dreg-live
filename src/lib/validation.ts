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

export const submitSchema = z.object({
  sessionSlug: z.string().min(1, 'Sessao obrigatoria.'),
  // Gerado no cliente e reenviado em cada tentativa de retry - permite ao
  // servidor detectar reenvio duplicado e devolver o registro existente
  // em vez de criar outro (ver /api/submit e responses.client_id).
  clientId: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Informe seu nome completo.').max(200),
  email: z.string().trim().email('E-mail invalido.').max(200),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => whatsappRegex.test(v), 'WhatsApp invalido (informe DDD + numero).'),
  company: z.string().trim().min(1, 'Informe a empresa.').max(200),
  role: z.string().trim().max(100).optional().or(z.literal('')),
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
