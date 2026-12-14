// Logica do assistente virtual. Frente responsavel: C.

import * as ia from '../ia/criarProvedorIA';
import type { PerguntaManual } from '../ia/provedorIA';
import { ErroHttp } from '../middlewares/erros.middleware';
import type { OrigemResposta } from '../models/instalacao.model';
import { listarFaq } from '../repositories/faq.repository';
import { registrar } from '../repositories/pergunta.repository';
import { buscarPorId } from '../repositories/produto.repository';
import type { PerguntaAssistenteInput } from '../schemas/assistente.schema';
import { lerManualTexto } from '../utils/pdf';
import { resolverInstalacaoId } from '../repositories/produto.repository';

export interface RespostaAssistente {
    resposta: string;
    origem: OrigemResposta;
}

const RESPOSTA_ENCAMINHADA =
    'Não encontrei uma resposta para essa dúvida no manual. Sua pergunta foi encaminhada para nossa equipe técnica.';

function normalizar(texto: string): string {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}



export async function responderPergunta(dados: PerguntaAssistenteInput): Promise<RespostaAssistente> {
    const produto = await buscarPorId(dados.produtoId);

    if (!produto) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Produto não encontrado.');
    }

    const faqs = await listarFaq(dados.produtoId);

    let resposta: string | null = null;
    let origem: OrigemResposta = 'ENCAMINHADA';
    let faqIdUtilizado: number | null = null;

    // 1. PADRAO: pergunta sugerida identificada por faqId
    if (dados.faqId != null) {
        const faqPadrao = faqs.find((item) => item.id === dados.faqId);
        if (faqPadrao) {
            resposta = faqPadrao.resposta;
            origem = 'PADRAO';
            faqIdUtilizado = faqPadrao.id;
        }
    }

    // 2. FAQ: texto livre comparado com palavras-chave cadastradas
    if (!resposta) {
        const perguntaNormalizada = normalizar(dados.pergunta);

        const faqCorrespondente = faqs.find((item) =>
            item.palavrasChave
                .split(/[\s,;]+/)
                .map(normalizar)
                .filter(Boolean)
                .some((palavra) => perguntaNormalizada.includes(palavra)),
        );

        if (faqCorrespondente) {
            resposta = faqCorrespondente.resposta;
            origem = 'FAQ';
            faqIdUtilizado = faqCorrespondente.id;
        }
    }

    // 3. IA: consulta o manual do produto (falha nunca gera 500)
    if (!resposta) {
        const manualTexto = await lerManualTexto(produto.manualArquivo);

        if (manualTexto) {
            try {
                const provedor = ia.criarProvedorIA();
                const perguntaManual: PerguntaManual = {
                    pergunta: dados.pergunta,
                    manualTexto,
                    produtoNome: produto.nome,
                };
                const resultadoIA = await provedor.responderPergunta(perguntaManual);

                if (resultadoIA.resposta && resultadoIA.resposta.trim()) {
                    resposta = resultadoIA.resposta.trim();
                    origem = 'IA';
                }
            } catch {

            }
        }
    }

    // 4. ENCAMINHADA: fallback quando nenhuma camada respondeu
    if (!resposta) {
        resposta = RESPOSTA_ENCAMINHADA;
        origem = 'ENCAMINHADA';
        faqIdUtilizado = null;
    }
    const instalacaoID = await resolverInstalacaoId(dados.instalacaoId) ? dados.instalacaoId : null;  
    // Registro obrigatório em perguntas_assistente para qualquer origem
    await registrar({
        produtoId: dados.produtoId,
        instalacaoId: instalacaoID ?? null,
        faqId: faqIdUtilizado,
        pergunta: dados.pergunta,
        resposta,
        origem
    });

    return { resposta, origem };
}