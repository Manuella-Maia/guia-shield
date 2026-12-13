// Schemas Zod da Central Administrativa: leitura de produto e gravação de etapas e FAQ.
// Frente: C. Usados pelo middleware validar() em admin.routes.ts.
import { z } from 'zod';

export const paramsIdProduto = z.object({
  id: z.coerce.number().int().min(1).max(4294967295),
});

// Palavras-chave do FAQ: sem acento, minúsculas, só letras, números e espaço
export function normalizarPalavrasChave(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Nome de arquivo de imagem: só [a-z0-9._-], até 255 caracteres, sem "/" nem "..".
// Não aceita nome começando com ponto (arquivo oculto).
const nomeImagem = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9._-]+$/, 'use só letras minúsculas, números, ponto, hífen e sublinhado')
  .refine((v) => !v.includes('..') && !v.startsWith('.'), 'nome de arquivo inválido');

// Texto opcional: sem espaços nas pontas, e vazio vira null. Se a chave for omitida, também é null.
const textoOuNulo = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null);

const etapaSchema = z.object({
  titulo: z.string().trim().max(120), // pode ser '' em rascunho; a publicação confere
  texto: z.string().trim().max(4000),
  alerta: textoOuNulo(300),
  critica: z.boolean(),
  imagem: nomeImagem.nullable().default(null),
  checklist: z.array(z.string().trim().min(1).max(200)).max(15).default([]),
});

// A ordem das etapas é a posição na lista: campos extras (como "ordem") são ignorados
export const bodyEtapas = z.object({
  etapas: z.array(etapaSchema).max(30),
});

// Normaliza e exige pelo menos uma palavra-chave depois de normalizar
const palavrasChave = z
  .string()
  .max(300)
  .transform(normalizarPalavrasChave)
  .pipe(z.string().min(1, 'informe ao menos uma palavra-chave'));

const faqSchema = z.object({
  etapaOrdem: z.number().int().min(1).max(255).nullable().default(null),
  pergunta: z.string().trim().min(1).max(200),
  palavrasChave,
  resposta: z.string().trim().min(1).max(4000),
  fonte: textoOuNulo(100),
});

export const bodyFaq = z.object({
  faq: z.array(faqSchema).max(30),
});

export const idParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});
export type IdParams = z.infer<typeof idParamsSchema>;
export type ParamsIdProduto = z.infer<typeof paramsIdProduto>;
export type BodyEtapas = z.infer<typeof bodyEtapas>;
export type BodyFaq = z.infer<typeof bodyFaq>;