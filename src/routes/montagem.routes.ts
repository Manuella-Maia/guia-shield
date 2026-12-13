import path from 'node:path';
import { Router } from 'express';
import { ErroHttp } from '../middlewares/erros.middleware';
import { validar } from '../middlewares/validacao.middleware';
import {
  bodyConfirmar,
  bodyIniciar,
  paramsConfirmar,
  paramsId,
  paramsSlug,
  type BodyConfirmar,
  type BodyIniciar,
  type ParamsConfirmar,
  type ParamsId,
  type ParamsSlug,
} from '../schemas/montagem.schema';
import {
  concluirInstalacao,
  confirmarEtapa,
  iniciarInstalacao,
  montarGuia,
  obterInstalacao,
} from '../services/instalacao.service';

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

// ---------------------------------------------------------------------------
// API do Guia de Montagem (Frente B).
// Fluxo: rota -> validar(schema) -> handler -> serviço (as regras ficam em instalacao.service.ts)
// ---------------------------------------------------------------------------

router.get('/api/guias/:slug', validar({ params: paramsSlug }), async (req, res) => {
  const { slug } = req.params as unknown as ParamsSlug;
  res.json(await montarGuia(slug));
});

router.post('/api/instalacoes', validar({ body: bodyIniciar }), async (req, res) => {
  const { slug } = req.body as BodyIniciar;
  res.status(201).json(await iniciarInstalacao(slug));
});

router.get('/api/instalacoes/:id', validar({ params: paramsId }), async (req, res) => {
  const { id } = req.params as unknown as ParamsId;
  res.json(await obterInstalacao(id));
});

router.post(
  '/api/instalacoes/:id/etapas/:ordem/confirmar',
  validar({ params: paramsConfirmar, body: bodyConfirmar }),
  async (req, res) => {
    const { id, ordem } = req.params as unknown as ParamsConfirmar;
    const { itens } = req.body as BodyConfirmar;
    res.json(await confirmarEtapa(id, ordem, itens));
  },
);

router.post('/api/instalacoes/:id/concluir', validar({ params: paramsId }), async (req, res) => {
  const { id } = req.params as unknown as ParamsId;
  res.json(await concluirInstalacao(id));
});

export default router;