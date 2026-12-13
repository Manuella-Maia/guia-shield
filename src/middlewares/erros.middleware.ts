import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class ErroHttp extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly pendencias?: string[],
  ) {
    super(mensagem);
    this.name = 'ErroHttp';
  }
}

// Handler provisório (501) para endpoints ainda não implementados
export function naoImplementado(frente: string): RequestHandler {
  return (_req, res) => {
    res.status(501).json({
      erro: {
        codigo: 'NAO_IMPLEMENTADO',
        mensagem: `Endpoint ainda não implementado (frente ${frente}).`,
      },
    });
  };
}

export const tratadorDeErros: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ErroHttp) {
      res.status(err.status).json({
        erro: {
          codigo: err.codigo,
          mensagem: err.message,
          ...(err.pendencias ? { pendencias: err.pendencias } : {}),
        },
      });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      erro: {
        codigo: 'DADOS_INVALIDOS',
        mensagem: 'Há campos inválidos na requisição.',
        campos: err.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message })),
      },
    });
    return;
  }

  // Erros do próprio express.json (JSON malformado / corpo grande demais)
  if (err && err.type === 'entity.parse.failed') {
    res.status(400).json({ erro: { codigo: 'JSON_INVALIDO', mensagem: 'JSON malformado.' } });
    return;
  }
  if (err && err.type === 'entity.too.large') {
    res.status(413).json({ erro: { codigo: 'CORPO_GRANDE', mensagem: 'Corpo da requisição grande demais.' } });
    return;
  }

  // Erro inesperado: detalhe só no log, nunca para o cliente
  console.error('Erro inesperado:', err);
  res.status(500).json({ erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro interno do servidor.' } });
};