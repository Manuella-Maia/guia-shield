import * as z from 'zod';


export const recomendacaoSchema = z.discriminatedUnion('modo', [
  z.object({
    modo: z.literal('leigo'),
    instalar: z.string().min(1),
    local: z.enum(['PEDESTRE', 'VEICULAR']),
    canos: z.number().int().min(1).max(4),
    dn: z.union([z.literal(50), z.literal(75), z.literal(100), z.literal(150)]).nullable(),
  }),
  z.object({
    modo: z.literal('tecnico'),
    sistema: z.string().optional(),
    categoria: z.string().optional(),
    norma: z.string().optional(),
    dn: z.union([z.literal(50), z.literal(75), z.literal(100), z.literal(150)]).nullable().optional(),
    observacoes: z.string().optional(),
  }),
]);

export const mapaParamsSchema = z.object({
  slug: z.string().trim().min(1, 'Slug obrigatório'),
});

export const mapaQuerySchema = z.object({
  dn: z.enum(['50', '75', '100', '150']).optional(),
});