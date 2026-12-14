import { z } from 'zod';

export const perguntaAssistenteSchema = z.object({
  produtoId: z.number().int().positive(),
  instalacaoId: z.string().uuid().nullable().optional(),
  faqId: z.number().int().positive().nullable().optional(),
  pergunta: z.string().trim().min(1).max(300),
});

export type PerguntaAssistenteInput = z.infer<typeof perguntaAssistenteSchema>;