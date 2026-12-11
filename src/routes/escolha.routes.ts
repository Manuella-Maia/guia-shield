import { Router } from 'express';
import { naoImplementado } from '../middlewares/erros.middleware';

const router = Router();

// Frente A (Guia de Escolha)
router.get('/api/produtos', naoImplementado('A'));
router.post('/api/recomendacoes', naoImplementado('A'));
router.get('/api/produtos/:slug/mapa', naoImplementado('A'));

export default router;