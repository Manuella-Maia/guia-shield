import { Router } from 'express';
import { naoImplementado } from '../middlewares/erros.middleware';
import { criarLimitadorAssistente } from '../middlewares/limites.middleware';

const router = Router();

// Frente C (assistente virtual)
router.post('/api/assistente/perguntas', criarLimitadorAssistente(), naoImplementado('C'));

export default router;