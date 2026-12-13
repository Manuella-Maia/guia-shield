import { Router } from 'express';
import { criarLimitadorLogin } from '../middlewares/limites.middleware';
import { validar } from '../middlewares/validacao.middleware';
import { bodyLogin, type BodyLogin } from '../schemas/auth.schema';
import { autenticar, encerrarSessao, iniciarSessao } from '../services/auth.service';

const router = Router();

// Frente C (autenticação).
// Fluxo do login: rota -> limitador (5 por 15 min por IP) -> validar(schema) -> handler -> serviço.
// O limitador vem ANTES do handler, então até corpos inválidos contam como tentativa.
router.post('/api/admin/login', criarLimitadorLogin(), validar({ body: bodyLogin }), async (req, res) => {
  const { email, senha } = req.body as BodyLogin;
  const usuario = await autenticar(email, senha);
  await iniciarSessao(req, usuario.id);
  res.json({ usuario });
});

// Funciona também sem sessão (não dá erro): sair de quem já saiu é inofensivo
router.post('/api/admin/logout', async (req, res) => {
  await encerrarSessao(req);
  res.clearCookie('ecocaixas.sid');
  res.json({ ok: true });
});

export default router;