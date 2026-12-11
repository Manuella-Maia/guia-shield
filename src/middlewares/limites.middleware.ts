import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';

function criar(windowMs: number, limit: number, mensagem: string): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ erro: { codigo: 'MUITAS_REQUISICOES', mensagem } });
    },
  });
}

// 5 tentativas por 15 minutos por IP
export function criarLimitadorLogin(): RequestHandler {
  return criar(15 * 60 * 1000, 5, 'Muitas tentativas de login. Tente novamente em alguns minutos.');
}

// 10 requisições por minuto por IP
export function criarLimitadorAssistente(): RequestHandler {
  return criar(60 * 1000, 10, 'Muitas perguntas em pouco tempo. Aguarde um instante.');
}