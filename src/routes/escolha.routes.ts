import { Router } from 'express';
import { naoImplementado } from '../middlewares/erros.middleware';
import {validar} from '../middlewares/validacao.middleware';
import {recomendacaoSchema} from '../schemas/recomendacaoSchema'
import * as recomendacaoService from   '../services/recomendacao.service';


const router = Router();

// Frente A (Guia de Escolha)
router.get('/produtos', async (_req, res) => {
  const produtos = await recomendacaoService.listarProdutos();
  res.json(produtos);
});


router.post('/api/recomendacoes',validar({body: recomendacaoSchema}), async (_req, res)=>{
    const recomendacao = await recomendacaoService.recomendar(_req.body);
    res.json(recomendacao);
});
router.get('/api/produtos/:slug/mapa', naoImplementado('A'));

export default router;