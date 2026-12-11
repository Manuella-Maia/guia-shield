import { Router } from 'express';
import { naoImplementado } from '../middlewares/erros.middleware';
import { criarLimitadorLogin } from '../middlewares/limites.middleware';

const router = Router();

// Frente C (autenticação). O limitador vem ANTES do handler do login.
router.post('/api/admin/login', criarLimitadorLogin(), naoImplementado('C'));
router.post('/api/admin/logout', naoImplementado('C'));

export default router;