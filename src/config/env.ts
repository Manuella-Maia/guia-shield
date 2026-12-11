import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    BASE_URL: z.string().url(),
    SESSION_SECRET: z.string().min(32, 'precisa ter no mínimo 32 caracteres'),
    DB_HOST: z.string().min(1),
    DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string(),
    DB_NAME: z.string().min(1),
    DB_NAME_TESTE: z.string().min(1),
    UPLOAD_DIR: z.string().min(1).default('./uploads'),
    ADMIN_EMAIL: z.string().email(),
    ADMIN_SENHA: z.string().min(8, 'precisa ter no mínimo 8 caracteres'),
    IA_MODO: z.enum(['mock', 'ollama', 'api']).default('mock'),
    OLLAMA_URL: z.string().url().default('http://localhost:11434'),
    OLLAMA_MODELO: z.string().min(1).default('llama3.2'),
    IA_API_KEY: z.string().default(''),
    PESO_LIMITE_KG: z.coerce.number().positive().default(80),
        // Número fictício de desenvolvimento (DDI + DDD + número, só dígitos)
    WHATSAPP_NUMERO: z
      .string()
      .regex(/^\d{10,15}$/, 'use só dígitos, com DDI e DDD (ex.: 5527999999999)')
      .default('5527999999999'),
  })
  .superRefine((v, ctx) => {
    if (v.IA_MODO === 'api' && !v.IA_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['IA_API_KEY'],
        message: 'obrigatória quando IA_MODO=api',
      });
    }
  });

const resultado = esquema.safeParse(process.env);

if (!resultado.success) {
  console.error('Configuração inválida no .env. Corrija as variáveis abaixo:');
  for (const erro of resultado.error.issues) {
    console.error(`  - ${erro.path.join('.') || '(geral)'}: ${erro.message}`);
  }
  process.exit(1);
}

const dados = resultado.data;

// Em testes, o banco usado é sempre o de teste
export const env = {
  ...dados,
  DB_NAME: dados.NODE_ENV === 'test' ? dados.DB_NAME_TESTE : dados.DB_NAME,
};

export type Env = typeof env;