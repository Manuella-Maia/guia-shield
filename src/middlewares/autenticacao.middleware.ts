import type { RequestHandler } from 'express';
import { ErroHttp } from './erros.middleware';

declare module 'express-session' {
  interface SessionData {
    usuarioId?: number;
  }
}

export const exigirAdmin: RequestHandler = (req, _res, next) => {
  if (!req.session?.usuarioId) {
    next(new ErroHttp(401, 'NAO_AUTENTICADO', 'Faça login para acessar esta área.'));
    return;
  }
  next();
};