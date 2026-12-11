import path from 'node:path';
import { Router } from 'express';
import { ErroHttp, naoImplementado } from '../middlewares/erros.middleware';

const router = Router();

// Frente B (Guia de Montagem): uma única página atende todos os produtos
router.get('/guia/:slug', (req, res, next) => {
  const slug = String(req.params.slug);
  if (!/^[a-z0-9-]+$/.test(slug)) {
    next(new ErroHttp(404, 'NAO_ENCONTRADO', 'Guia não encontrado.'));
    return;
  }
  res.sendFile(path.resolve(process.cwd(), 'public', 'montagem', 'guia.html'));
});

// Frente B
router.get('/api/guias/:slug', naoImplementado('B'));
router.post('/api/instalacoes', naoImplementado('B'));
router.get('/api/instalacoes/:id', naoImplementado('B'));
router.post('/api/instalacoes/:id/etapas/:ordem/confirmar', naoImplementado('B'));
router.post('/api/instalacoes/:id/concluir', naoImplementado('B'));

export default router;