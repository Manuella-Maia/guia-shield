// Gestão dos guias na Central Administrativa: leitura do produto e gravação de etapas e FAQ.
// Frente: C. Regra do projeto: nada aqui altera o slug nem os dados técnicos do produto.
import { ErroHttp } from '../middlewares/erros.middleware';
import type { Produto } from '../models/produto.model';
import {
  listarEtapasComChecklist,
  substituirEtapas,
  type EtapaEntrada,
} from '../repositories/etapa.repository';
import { listarFaq, substituirFaq, type FaqEntrada } from '../repositories/faq.repository';
import * as produtos from '../repositories/produto.repository';
import type { GuiaPublico } from './instalacao.service';
import { env } from '../config/env';
import { gerarQrCodePng, montarUrlDoGuia } from '../utils/qrcode';

export interface ProdutoResumoAdmin {
  id: number;
  slug: string;
  nome: string;
  categoria: string;
  sistema: Produto['sistema'];
  carga: Produto['carga'];
  statusGuia: Produto['statusGuia'];
}

export interface DetalheAdmin {
  produto: {
    id: number;
    slug: string;
    nome: string;
    categoria: string;
    sistema: Produto['sistema'];
    carga: Produto['carga'];
    dnMin: number;
    dnMax: number;
    entradasMax: number;
    medidaInterna: string;
    pesoKg: number;
    norma: string | null;
    tempoEstimadoMin: number | null;
    motivoRecomendacao: string | null;
    imagem: string | null;
    imagemMapa: string | null;
    pecas: string[];
    ferramentas: string[];
    statusGuia: Produto['statusGuia'];
  };
  etapas: {
    ordem: number;
    titulo: string;
    texto: string;
    alerta: string | null;
    critica: boolean;
    imagem: string | null;
    checklist: string[]; // aqui o checklist é lista de textos (igual ao PUT)
  }[];
  faq: {
    id: number;
    etapaOrdem: number | null;
    pergunta: string;
    palavrasChave: string;
    resposta: string;
    fonte: string | null;
  }[];
}

// Leitura segura do JSON de peças e ferramentas: malformado (ou que não seja lista) vira []
function lerLista(texto: string | null): string[] {
  if (!texto) return [];
  try {
    const dados: unknown = JSON.parse(texto);
    return Array.isArray(dados) ? dados.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

async function exigirProduto(id: number): Promise<Produto> {
  const produto = await produtos.buscarPorId(id);
  if (!produto) throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Produto não encontrado.');
  return produto;
}

// Só guia em RASCUNHO pode ser editado (o instalador pode estar usando o publicado)
async function exigirEditavel(id: number): Promise<Produto> {
  const produto = await exigirProduto(id);
  if (produto.statusGuia === 'PUBLICADO') {
    throw new ErroHttp(409, 'GUIA_PUBLICADO', 'Despublique o guia antes de editar.');
  }
  return produto;
}

async function montarDetalhe(produto: Produto): Promise<DetalheAdmin> {
  const [etapas, faq] = await Promise.all([listarEtapasComChecklist(produto.id), listarFaq(produto.id)]);
  return {
    produto: {
      id: produto.id,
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
      tempoEstimadoMin: produto.tempoEstimadoMin,
      motivoRecomendacao: produto.motivoRecomendacao,
      imagem: produto.imagem,
      imagemMapa: produto.imagemMapa,
      pecas: lerLista(produto.pecas),
      ferramentas: lerLista(produto.ferramentas),
      statusGuia: produto.statusGuia,
    },
    etapas: etapas.map((e) => ({
      ordem: e.ordem,
      titulo: e.titulo,
      texto: e.texto,
      alerta: e.alerta,
      critica: e.critica,
      imagem: e.imagem,
      checklist: e.checklist.map((c) => c.texto),
    })),
    faq: faq.map((f) => ({
      id: f.id,
      etapaOrdem: f.etapaOrdem,
      pergunta: f.pergunta,
      palavrasChave: f.palavrasChave,
      resposta: f.resposta,
      fonte: f.fonte,
    })),
  };
}

export async function listarProdutosAdmin(): Promise<ProdutoResumoAdmin[]> {
  const lista = await produtos.listar();
  return lista.map((p) => ({
    id: p.id,
    slug: p.slug,
    nome: p.nome,
    categoria: p.categoria,
    sistema: p.sistema,
    carga: p.carga,
    statusGuia: p.statusGuia,
  }));
}

export async function obterProdutoAdmin(id: number): Promise<DetalheAdmin> {
  return montarDetalhe(await exigirProduto(id));
}

// Ordem das verificações (as duas primeiras já foram feitas pelo validar() na rota):
// 1. id e corpo válidos (400) 2. produto existe (404) 3. guia em rascunho (409)
export async function gravarEtapas(id: number, etapas: EtapaEntrada[]): Promise<DetalheAdmin> {
  const produto = await exigirEditavel(id);
  await substituirEtapas(id, etapas);
  return montarDetalhe(produto);
}

export async function gravarFaq(id: number, faq: FaqEntrada[]): Promise<DetalheAdmin> {
  const produto = await exigirEditavel(id);
  await substituirFaq(id, faq);
  return montarDetalhe(produto);
}


export async function publicarGuia(id: number) {
  const produto = await produtos.buscarPorId(id);

  if (!produto) {
    throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Produto não encontrado.');
  }

  const etapas = await listarEtapasComChecklist(id);

  const pendencias: string[] = [];
  const avisos: string[] = [];

  if (etapas.length === 0) {
    pendencias.push('O guia precisa ter ao menos uma etapa cadastrada.');
  }

  for (const etapa of etapas) {
    if (!etapa.titulo.trim()) {
      pendencias.push(`Etapa ${etapa.ordem}: título obrigatório.`);
    }

    if (!etapa.texto.trim()) {
      pendencias.push(`Etapa ${etapa.ordem}: texto obrigatório.`);
    }

    if (etapa.critica && etapa.checklist.length === 0) {
      pendencias.push(
        `Etapa ${etapa.ordem}: etapa crítica exige ao menos um item no checklist.`,
      );
    }

    if (!etapa.imagem) {
      avisos.push(`Etapa ${etapa.ordem} está sem imagem.`);
    }
  }

    if (pendencias.length > 0) {
    throw new ErroHttp(
      422,
      'GUIA_INCOMPLETO',
      'O guia possui pendências e não pode ser publicado.',
      pendencias,
    );
  }

  await produtos.atualizarStatusGuia(id, 'PUBLICADO');

  return {
    statusGuia: 'PUBLICADO' as const,
    avisos,
  };
}

export async function despublicarGuia(id: number) {
  const produto = await produtos.buscarPorId(id);

  if (!produto) {
    throw new ErroHttp(404, 'NAO_ENCONTRADO', 'Produto não encontrado.');
  }

  await produtos.atualizarStatusGuia(id, 'RASCUNHO');

  return {
    statusGuia: 'RASCUNHO' as const,
  };
}

// ---------------------------------------------------------------------------
// Prévia do guia (branch feature/admin-previa-api).
// Mesmo formato do guia público (GET /api/guias/:slug), mas para QUALQUER status,
// inclusive rascunho. Só leitura: não cria instalação nem registra pergunta.
// ---------------------------------------------------------------------------

export interface PreviaGuia extends GuiaPublico {
  previa: true;
  statusGuia: Produto['statusGuia'];
}

// Não reutiliza montarGuia() porque ele recusa rascunho (404), e isso é a regra do guia público.
// Se o formato do guia público mudar, o tipo GuiaPublico acusa erro de compilação aqui.
export async function montarPrevia(id: number): Promise<PreviaGuia> {
  const produto = await exigirProduto(id);
  const etapas = await listarEtapasComChecklist(produto.id);

  return {
    produto: {
      slug: produto.slug,
      nome: produto.nome,
      norma: produto.norma,
      pesoKg: produto.pesoKg,
      tempoEstimadoMin: produto.tempoEstimadoMin,
      imagem: produto.imagem,
    },
    pecas: lerLista(produto.pecas),
    ferramentas: lerLista(produto.ferramentas),
    etapas: etapas.map((e) => ({
      ordem: e.ordem,
      titulo: e.titulo,
      texto: e.texto,
      alerta: e.alerta,
      critica: e.critica,
      imagem: e.imagem,
      checklist: e.checklist.map((c) => ({
        ordem: c.ordem,
        texto: c.texto,
      })),
    })),
    previa: true,
    statusGuia: produto.statusGuia,
  };
}

// ---------------------------------------------------------------------------
// QR Code do guia (branch feature/admin-qrcode-api).
// O endereço é montado AQUI, no servidor: BASE_URL + /guia/ + slug lido do banco.
// Nada que venha da requisição (além do id do produto) entra no QR Code.
// ---------------------------------------------------------------------------

export interface QrCodeGuia {
  png: Buffer;
  slug: string;
}

// Ordem das verificações: id válido (400, no validar) -> produto existe (404) -> guia publicado (409)
export async function gerarQrCodeDoGuia(id: number): Promise<QrCodeGuia> {
  const produto = await exigirProduto(id);
  if (produto.statusGuia !== 'PUBLICADO') {
    throw new ErroHttp(409, 'GUIA_NAO_PUBLICADO', 'Publique o guia antes de gerar o QR Code.');
  }
  const url = montarUrlDoGuia(produto.slug, env.BASE_URL);
  return { png: await gerarQrCodePng(url), slug: produto.slug };
}