// Schemas Zod do login do administrador. Frente: C.
// Usados pelo middleware validar() em auth.routes.ts.
import { z } from 'zod';

// Sem validar o formato do e-mail de propósito: e-mail ou senha errados dão sempre o mesmo 401.
// Os limites evitam textos gigantes chegando ao bcrypt.
export const bodyLogin = z.object({
  email: z.string().trim().min(1).max(150),
  senha: z.string().min(1).max(100),
});

export type BodyLogin = z.infer<typeof bodyLogin>;