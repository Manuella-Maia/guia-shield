import { Router } from 'express';
import { validar } from '../middlewares/validacao.middleware';
import * as escolhaSchema from '../schemas/escolha.schema'
import * as recomendacaoService from '../services/recomendacao.service';


const router = Router();

// Frente A (Guia de Escolha)
router.get('/api/produtos', async (_req, res) => {
    const produtos = await recomendacaoService.listarProdutos();
    res.json(produtos);
});


router.post('/api/recomendacoes', validar({ body: escolhaSchema.recomendacaoSchema }), async (_req, res) => {
    const recomendacao = await recomendacaoService.recomendar(_req.body);
    res.json(recomendacao);
});


router.get('/api/produtos/:slug/mapa', validar({ params: escolhaSchema.mapaParamsSchema, query: escolhaSchema.mapaQuerySchema }), async (_req, res) => {
    const dn = _req.query.dn ? Number(_req.query.dn) : undefined;
    const mapa = await recomendacaoService.obterMapa(_req.params.slug, dn);
    res.json(mapa);
});

export default router;