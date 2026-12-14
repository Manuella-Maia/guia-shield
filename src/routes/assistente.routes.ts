import { Router } from 'express';
import { criarLimitadorAssistente } from '../middlewares/limites.middleware';
import * as assistenteSchema from '../schemas/assistente.schema';
import {validar} from '../middlewares/validacao.middleware';
import {responderPergunta} from '../services/assistente.service';

const router = Router();

// Frente C (assistente virtual)
router.post('/api/assistente/perguntas', criarLimitadorAssistente(), validar({body: assistenteSchema.perguntaAssistenteSchema}), async (_req, res)=>{
const dados: assistenteSchema.PerguntaAssistenteInput = _req.body;
    const resultado = await responderPergunta({
      produtoId: dados.produtoId,
      instalacaoId: dados.instalacaoId ?? null,
      faqId: dados.faqId ?? null,
      pergunta: dados.pergunta,
    });

    res.json(resultado);
});

export default router;