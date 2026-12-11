import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { ZodError } from 'zod';

interface Esquemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

// No Express 5, req.query é um getter; por isso redefinimos a propriedade
function substituir(req: object, chave: 'body' | 'params' | 'query', valor: unknown): void {
  Object.defineProperty(req, chave, { value: valor, writable: true, configurable: true, enumerable: true });
}

export function validar(esquemas: Esquemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (esquemas.body) substituir(req, 'body', esquemas.body.parse(req.body));
      if (esquemas.params) substituir(req, 'params', esquemas.params.parse(req.params));
      if (esquemas.query) substituir(req, 'query', esquemas.query.parse(req.query));
      next();
    } catch (erro) {
      // ZodError vira 400 no tratador final
      next(erro instanceof ZodError ? erro : erro);
    }
  };
}