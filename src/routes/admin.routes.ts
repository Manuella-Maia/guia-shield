import { Router } from 'express';
import { exigirAdmin } from '../middlewares/autenticacao.middleware';
import { naoImplementado } from '../middlewares/erros.middleware';
import { validar } from '../middlewares/validacao.middleware';
import { obterIndicadores } from '../services/painel.service';
import { queryQrCode, type QueryQrCode } from '../schemas/qrcode.schema';
import {
  bodyEtapas,
  bodyFaq,
  paramsIdProduto,
  type BodyEtapas,
  type BodyFaq,
  type ParamsIdProduto,
  idParamsSchema
} from '../schemas/admin.schema';
import {
  gravarEtapas,
  gravarFaq,
  listarProdutosAdmin,
  obterProdutoAdmin,
  montarPrevia,
  publicarGuia,
  despublicarGuia,
  gerarQrCodeDoGuia
} from '../services/produtoAdmin.service';

const router = Router();

// Tudo em /api/admin/* exige login (antes dos handlers abaixo, então 401 vem antes de 400).
// Este router é registrado DEPOIS do auth.routes, então login/logout não passam por aqui.
router.use('/api/admin', exigirAdmin);

// ---------------------------------------------------------------------------
// Central Administrativa (Frente C): leitura de produto e gravação de etapas e FAQ
// Fluxo: rota -> exigirAdmin -> validar(schema) -> handler -> serviço
// ---------------------------------------------------------------------------

// >>> Rotas desta branch (feature/admin-guia-api)
router.get('/api/admin/produtos', async (_req, res) => {
  res.json(await listarProdutosAdmin());
});

router.get('/api/admin/produtos/:id', validar({ params: paramsIdProduto }), async (req, res) => {
  const { id } = req.params as unknown as ParamsIdProduto;
  res.json(await obterProdutoAdmin(id));
});

router.put(
  '/api/admin/produtos/:id/etapas',
  validar({ params: paramsIdProduto, body: bodyEtapas }),
  async (req, res) => {
    const { id } = req.params as unknown as ParamsIdProduto;
    const { etapas } = req.body as BodyEtapas;
    res.json(await gravarEtapas(id, etapas));
  },
);

router.put(
  '/api/admin/produtos/:id/faq',
  validar({ params: paramsIdProduto, body: bodyFaq }),
  async (req, res) => {
    const { id } = req.params as unknown as ParamsIdProduto;
    const { faq } = req.body as BodyFaq;
    res.json(await gravarFaq(id, faq));
  },
);

// Prévia do guia, inclusive em rascunho (feature/admin-previa-api)
router.get('/api/admin/produtos/:id/previa', validar({ params: paramsIdProduto }), async (req, res) => {
  const { id } = req.params as unknown as ParamsIdProduto;
  res.set('Cache-Control', 'no-store'); // rascunho não deve ficar guardado em cache
  res.json(await montarPrevia(id));
});

// >>> Continuam em 501 (outras branches ou depois de terça)
router.put('/api/admin/produtos/:id', naoImplementado('C'));
router.post('/api/admin/uploads/imagem', naoImplementado('C'));
router.post('/api/admin/produtos/:id/manual', naoImplementado('C'));
router.post('/api/admin/produtos/:id/rascunho-ia', naoImplementado('C'));

router.post('/api/admin/produtos/:id/publicar', validar({params: idParamsSchema}), async (_req,res)=>{
  const resultado = await publicarGuia(Number(_req.params.id));
  res.json(resultado);
} );
router.post('/api/admin/produtos/:id/despublicar', validar({params: idParamsSchema}), async (_req,res)=>{
  const resultado = await despublicarGuia(Number(_req.params.id));
  res.json(resultado);
});

// QR Code do guia publicado (feature/admin-qrcode-api)
router.get(
  '/api/admin/produtos/:id/qrcode',
  validar({ params: paramsIdProduto, query: queryQrCode }),
  async (req, res) => {
    const { id } = req.params as unknown as ParamsIdProduto;
    const { baixar } = req.query as unknown as QueryQrCode;
    const { png, slug } = await gerarQrCodeDoGuia(id);

    res.set('Content-Type', 'image/png');
    res.set('Cache-Control', 'no-store');
    // O slug só tem [a-z0-9-], então é seguro dentro do nome do arquivo
    if (baixar === '1') res.set('Content-Disposition', `attachment; filename="qr-${slug}.png"`);
    res.send(png);
  },
);

// Indicadores do painel: só números agregados (feature/admin-indicadores-api)
router.get('/api/admin/indicadores', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await obterIndicadores());
});

export default router;