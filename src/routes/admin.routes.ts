import { Router } from 'express';
import { exigirAdmin } from '../middlewares/autenticacao.middleware';
import { naoImplementado } from '../middlewares/erros.middleware';

const router = Router();

// Tudo em /api/admin/* exige login (antes dos handlers 501).
// Este router é registrado DEPOIS do auth.routes, então login/logout não passam por aqui.
router.use('/api/admin', exigirAdmin);

// Frente C (Central Administrativa)
// router.get('/api/admin/produtos', naoImplementado('C')); NÃO IMPLEMENTAR 
router.get('/api/admin/produtos/:id', naoImplementado('C'));
router.post('/api/admin/produtos', naoImplementado('C'));
router.put('/api/admin/produtos/:id', naoImplementado('C'));
router.put('/api/admin/produtos/:id/etapas', naoImplementado('C'));
router.put('/api/admin/produtos/:id/faq', naoImplementado('C'));
router.post('/api/admin/uploads/imagem', naoImplementado('C'));
router.post('/api/admin/produtos/:id/manual', naoImplementado('C'));
router.post('/api/admin/produtos/:id/rascunho-ia', naoImplementado('C'));
router.post('/api/admin/produtos/:id/publicar', naoImplementado('C'));
router.post('/api/admin/produtos/:id/despublicar', naoImplementado('C'));
router.get('/api/admin/produtos/:id/qrcode', naoImplementado('C'));
router.get('/api/admin/produtos/:id/previa', naoImplementado('C'));
router.get('/api/admin/indicadores', naoImplementado('C'));

export default router;