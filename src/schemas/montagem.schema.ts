// Schemas Zod do Guia de Montagem. Frente: B.
// Usados pelo middleware validar() nas rotas de montagem.routes.ts.
import { z } from 'zod';

// Slug fora do padrão simplesmente não é encontrado (404), igual à página /guia/:slug
export const paramsSlug = z.object({ slug: z.string().min(1).max(80) });

export const bodyIniciar = z.object({ slug: z.string().min(1).max(80) });

export const paramsId = z.object({ id: z.uuid() });

export const paramsConfirmar = z.object({
  id: z.uuid(),
  ordem: z.coerce.number().int().min(1).max(255),
});

// Ordens dos itens marcados no checklist. O campo é obrigatório (pode ser lista vazia).
export const bodyConfirmar = z.object({
  itens: z.array(z.number().int().min(1).max(255)).max(50),
});

export type ParamsSlug = z.infer<typeof paramsSlug>;
export type BodyIniciar = z.infer<typeof bodyIniciar>;
export type ParamsId = z.infer<typeof paramsId>;
export type ParamsConfirmar = z.infer<typeof paramsConfirmar>;
export type BodyConfirmar = z.infer<typeof bodyConfirmar>;