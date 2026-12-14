// Schema Zod da query do QR Code. Frente: C. Usado pelo middleware validar() em admin.routes.ts.
import { z } from 'zod';

// Só "baixar" é lido. Qualquer outro parâmetro (inclusive "url") é descartado pelo zod,
// então o endereço do QR nunca vem da requisição.
export const queryQrCode = z.object({
  baixar: z.string().max(10).optional(),
});

export type QueryQrCode = z.infer<typeof queryQrCode>;