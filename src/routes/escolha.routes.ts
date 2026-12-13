import { Router } from 'express';
import { naoImplementado } from '../middlewares/erros.middleware';
import * as recomendacaoService from   '../services/recomendacao.service';

const router = Router();

// Frente A (Guia de Escolha)
router.get('/produtos', async (_req, res) => {
  const produtos = await recomendacaoService.listarProdutos();
  res.json(produtos);
});
router.post('/api/recomendacoes', naoImplementado('A'));
router.get('/api/produtos/:slug/mapa', naoImplementado('A'));

export default router;