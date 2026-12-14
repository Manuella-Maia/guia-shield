
// Regras de recomendacao. Frente responsavel: A.

// Imports
import * as produtoRepository from '../repositories/produto.repository';
import * as mapaRepository from '../repositories/mapa.repository';
import { recomendacaoSchema } from '../schemas/escolha.schema';
import { env } from '../config/env';
import * as z from 'zod';
import { ErroHttp } from '../middlewares/erros.middleware';

// Tipos e Interfaces
type DadosRecomendacao = z.infer<typeof recomendacaoSchema>;

interface FiltroRecomendacao {
    sistema?: string;
    carga?: string;
    canos?: number;
    dn: number | null;
    categoria?: string;
    norma?: string;
}

export interface RespostaRecomendacao {
    geral: boolean;
    aviso: string | null;
    justificativa: string;
    dn: number | null;
    produto: {
        slug: string;
        nome: string;
        categoria: string;
        medidaInterna: string;
        pesoKg: number;
        norma: string | null;
        imagem: string | null;
        pesoAlto: boolean;
        guiaPublicado: boolean;
    } | null;
    whatsappUrl: string;
}

interface PontoMapaResposta {
    numero: number;
    x: number;
    y: number;
    nome: string;
    medida: string;
    encaixe: string;
    dica: string;
}

interface RespostaMapa {
    pontos: PontoMapaResposta[];
}

// ROTA GET produtos
async function listarProdutos() {
    const listaProdutos = await produtoRepository.listar();

    return listaProdutos.map((produto) => ({
        slug: produto.slug,
        nome: produto.nome,
        categoria: produto.categoria,
        sistema: produto.sistema,
        carga: produto.carga,
        dnMin: produto.dnMin,
        dnMax: produto.dnMax,
        entradasMax: produto.entradasMax,
        medidaInterna: produto.medidaInterna,
        pesoKg: produto.pesoKg,
        norma: produto.norma,
        imagem: produto.imagem,
        guiaPublicado: produto.statusGuia === 'PUBLICADO',
    }));
}

// ROTA POST recomendacoes

function montarWhatsappUrl(mensagem: string): string {
    return `https://wa.me/${env.WHATSAPP_NUMERO}?text=${encodeURIComponent(mensagem)}`;
}

// Normaliza os dados recebidos conforme o modo de recomendação
function normalizarFiltro(dados: DadosRecomendacao): FiltroRecomendacao {
    if (dados.modo === 'leigo') {
        return {
            sistema: dados.instalar,
            carga: dados.local,
            canos: dados.canos,
            dn: dados.dn ?? null,
        };
    }

    return {
        sistema: dados.sistema,
        categoria: dados.categoria,
        norma: dados.norma,
        dn: dados.dn ?? null,
    };
}

async function recomendar(dados: DadosRecomendacao) {
    const filtro = normalizarFiltro(dados);
    const dn = filtro.dn ?? null;
    const sistema = filtro.sistema?.trim();

    // 1. Sem sistema informado -> recomendação geral
    if (!sistema) {
        return {
            geral: true,
            aviso: 'Informe o sistema desejado ou fale com nossa equipe para uma indicação sob medida.',
            justificativa: 'Sistema não informado para filtrar um produto específico.',
            dn,
            produto: null,
            whatsappUrl: montarWhatsappUrl(
                'Olá! Preciso de ajuda para escolher uma caixa Ecocaixas.'
            ),
        };
    }

    // 2. Busca no repositório, aplica filtros e desempata por ordem alfabética
    const produtos = await produtoRepository.listar();

    const compativeis = produtos
        .filter((produto) => {
            // Sistema: comparação exata
            if (produto.sistema !== sistema) return false;

            // Carga: comparação exata
            if (filtro.carga && produto.carga !== filtro.carga) return false;

            // Entradas: valida somente quando existe limite cadastrado
            if (
                filtro.canos != null &&
                produto.entradasMax > 0 &&
                produto.entradasMax < filtro.canos
            ) {
                return false;
            }

            // DN: valida somente quando existe faixa cadastrada
            if (
                dn != null &&
                (produto.dnMin > 0 || produto.dnMax > 0) &&
                (produto.dnMin > dn || produto.dnMax < dn)
            ) {
                return false;
            }

            // Categoria
            if (
                filtro.categoria?.trim() &&
                produto.categoria !== filtro.categoria.trim()
            ) {
                return false;
            }

            // Norma
            if (filtro.norma?.trim()) {
                if (!produto.norma) return false;

                const buscaNorma = filtro.norma.trim().toLowerCase();

                if (!produto.norma.toLowerCase().includes(buscaNorma)) {
                    return false;
                }
            }

            return true;
        })
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    // 3. Nenhum produto compatível -> recomendação geral
    if (compativeis.length === 0) {
        return {
            geral: true,
            aviso: 'Nenhum produto específico atendeu a todos os critérios. Fale com nossa equipe para uma indicação sob medida.',
            justificativa: 'Nenhum produto compatível encontrado para os critérios informados.',
            dn,
            produto: null,
            whatsappUrl: montarWhatsappUrl(
                'Olá! Preciso de ajuda para escolher uma caixa Ecocaixas.'
            ),
        };
    }

    // 4. Produto encontrado
    const escolhido = compativeis[0];

    const criterios: string[] = [
        `sistema ${escolhido.sistema}`,
    ];

    if (filtro.carga) {
        criterios.push(`carga ${escolhido.carga}`);
    }

    // Quantidade de entradas: informa se não há limite cadastrado
    if (filtro.canos != null) {
        if (escolhido.entradasMax > 0) {
            criterios.push(
                `${filtro.canos} entrada(s) (suporta até ${escolhido.entradasMax})`
            );
        } else {
            criterios.push(
                'quantidade de entradas não cadastrada; necessita confirmação'
            );
        }
    }

    // DN: informa se não há faixa cadastrada
    if (dn != null) {
        if (escolhido.dnMin > 0 || escolhido.dnMax > 0) {
            criterios.push(
                `DN ${dn} mm (faixa ${escolhido.dnMin} a ${escolhido.dnMax} mm)`
            );
        } else {
            criterios.push(
                `DN ${dn} mm não validado; necessita confirmação`
            );
        }
    }

    if (filtro.categoria?.trim()) {
        criterios.push(`categoria ${escolhido.categoria}`);
    }

    if (filtro.norma?.trim()) {
        criterios.push(`norma ${escolhido.norma}`);
    }

    return {
        geral: false,
        aviso: null,
        justificativa: `Critérios atendidos: ${criterios.join(', ')}.`,
        dn,
        produto: {
            slug: escolhido.slug,
            nome: escolhido.nome,
            categoria: escolhido.categoria,
            medidaInterna: escolhido.medidaInterna,
            pesoKg: escolhido.pesoKg,
            norma: escolhido.norma ?? null,
            imagem: escolhido.imagem ?? null,
            pesoAlto: escolhido.pesoKg > env.PESO_LIMITE_KG,
            guiaPublicado: escolhido.statusGuia === 'PUBLICADO',
        },
        whatsappUrl: montarWhatsappUrl(
            `Olá! Tenho interesse no produto ${escolhido.nome}.`
        ),
    };
}

// ROTA GET produtos/:slug/mapa

function substituirTubo(texto: string, valorTubo: string): string {
    return texto.replaceAll('{tubo}', valorTubo);
}

async function obterMapa(slug: string, dn?: number) {
    // 1. 404 se o slug não existir
    const produto = await produtoRepository.buscarPorSlug(slug);

    if (!produto) {
        throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Recurso não encontrado.');
    }

    // 2. Lista vazia (200 OK) se o produto não tiver pontos cadastrados
    const pontosBanco = await mapaRepository.listarPontos(produto.id);

    if (pontosBanco.length === 0) {
        return { pontos: [] };
    }

    // 3. Substitui {tubo} e devolve os campos do contrato
    const textoTubo = dn != null ? `Ø ${dn} mm` : 'conforme o tubo';

    const pontos = pontosBanco.map((ponto) => ({
        numero: ponto.numero,
        x: ponto.x,
        y: ponto.y,
        nome: substituirTubo(ponto.nome, textoTubo),
        medida: substituirTubo(ponto.medida, textoTubo),
        encaixe: substituirTubo(ponto.encaixe, textoTubo),
        dica: ponto.dica ? substituirTubo(ponto.dica, textoTubo) : '',
    }));

    return { pontos };
}

export {
    listarProdutos,
    recomendar,
    obterMapa,
};
