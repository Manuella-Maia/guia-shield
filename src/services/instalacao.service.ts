// Regras do Guia de Montagem: guia público e progresso da instalação. Frente: B.
// A regra do RF10 (ordem das etapas e checklist das etapas críticas) vive AQUI,
// no servidor, e não na tela.
import { ErroHttp } from '../middlewares/erros.middleware';
import type { EtapaComChecklist } from '../repositories/etapa.repository';
import { listarEtapasComChecklist } from '../repositories/etapa.repository';
import * as instalacoes from '../repositories/instalacao.repository';
import * as produtos from '../repositories/produto.repository';

export interface GuiaPublico {
  produto: {
    slug: string;
    nome: string;
    norma: string | null;
    pesoKg: number;
    tempoEstimadoMin: number | null;
    imagem: string | null;
  };
  pecas: string[];
  ferramentas: string[];
  etapas: {
    ordem: number;
    titulo: string;
    texto: string;
    alerta: string | null;
    critica: boolean;
    imagem: string | null;
    checklist: { ordem: number; texto: string }[];
  }[];
}

export interface EstadoInstalacao {
  id: string;
  etapaAtual: number;
  etapasConfirmadas: number[];
}

export interface InstalacaoDetalhada extends EstadoInstalacao {
  slug: string;
  concluida: boolean;
}

export interface ResultadoConclusao {
  concluida: true;
  resumo: { ordem: number; titulo: string }[];
}

const naoEncontrado = (mensagem: string) => new ErroHttp(404, 'NAO_ENCONTRADO', mensagem);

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

function paraEstado(i: instalacoes.InstalacaoRegistro): EstadoInstalacao {
  return { id: i.id, etapaAtual: i.etapaAtual, etapasConfirmadas: i.etapasConfirmadas };
}

// A próxima etapa a confirmar; total + 1 significa "tudo confirmado, falta concluir"
function calcularEtapaAtual(etapas: EtapaComChecklist[], confirmadas: number[]): number {
  const pendente = etapas.find((e) => !confirmadas.includes(e.ordem));
  return pendente ? pendente.ordem : etapas.length + 1;
}

// ---------------------------------------------------------------------------
// Guia público
// ---------------------------------------------------------------------------

// Só guia PUBLICADO. Rascunho e slug inexistente dão o mesmo 404 (não revela que existe).
export async function montarGuia(slug: string): Promise<GuiaPublico> {
  const produto = await produtos.buscarPorSlug(slug);
  if (!produto || produto.statusGuia !== 'PUBLICADO') throw naoEncontrado('Guia não encontrado.');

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
      checklist: e.checklist.map((c) => ({ ordem: c.ordem, texto: c.texto })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Instalação
// ---------------------------------------------------------------------------

export async function iniciarInstalacao(slug: string): Promise<EstadoInstalacao> {
  const produto = await produtos.buscarPorSlug(slug);
  if (!produto || produto.statusGuia !== 'PUBLICADO') throw naoEncontrado('Guia não encontrado.');
  return paraEstado(await instalacoes.criar(produto.id));
}

async function carregarInstalacao(id: string) {
  const instalacao = await instalacoes.buscarPorId(id);
  if (!instalacao) throw naoEncontrado('Instalação não encontrada.');
  const produto = await produtos.buscarPorId(instalacao.produtoId);
  if (!produto) throw naoEncontrado('Instalação não encontrada.');
  return { instalacao, produto };
}

// Para confirmar e concluir: o guia precisa continuar publicado
async function carregarParaAgir(id: string) {
  const { instalacao, produto } = await carregarInstalacao(id);
  if (produto.statusGuia !== 'PUBLICADO') throw naoEncontrado('Guia não encontrado.');
  const etapas = await listarEtapasComChecklist(produto.id);
  return { instalacao, etapas };
}

// Continua respondendo mesmo se o guia foi despublicado (para a tela poder retomar/avisar)
export async function obterInstalacao(id: string): Promise<InstalacaoDetalhada> {
  const { instalacao, produto } = await carregarInstalacao(id);
  return {
    ...paraEstado(instalacao),
    slug: produto.slug,
    concluida: instalacao.concluidaEm !== null,
  };
}

// Ordem das verificações:
// 1. instalação, guia publicado e etapa existem (404)
// 2. etapa já confirmada: só devolve o estado
// 3. etapas anteriores confirmadas (409 ETAPA_FORA_DE_ORDEM)
// 4. etapa crítica com o checklist completo (422 CHECKLIST_INCOMPLETO)
// 5. grava o progresso
export async function confirmarEtapa(id: string, ordem: number, itens: number[]): Promise<EstadoInstalacao> {
  const { instalacao, etapas } = await carregarParaAgir(id);

  const etapa = etapas.find((e) => e.ordem === ordem);
  if (!etapa) throw naoEncontrado('Etapa não encontrada.');

  if (instalacao.etapasConfirmadas.includes(ordem)) return paraEstado(instalacao);

  const anteriorPendente = etapas.some((e) => e.ordem < ordem && !instalacao.etapasConfirmadas.includes(e.ordem));
  if (anteriorPendente) {
    throw new ErroHttp(409, 'ETAPA_FORA_DE_ORDEM', 'Confirme as etapas anteriores antes desta.');
  }

  if (etapa.critica) {
    const marcados = new Set(itens);
    const faltando = etapa.checklist.filter((c) => !marcados.has(c.ordem));
    if (faltando.length > 0) {
      throw new ErroHttp(
        422,
        'CHECKLIST_INCOMPLETO',
        'Marque todos os itens do checklist desta etapa importante para continuar.',
      );
    }
  }

  const confirmadas = [...instalacao.etapasConfirmadas, ordem].sort((a, b) => a - b);
  const etapaAtual = calcularEtapaAtual(etapas, confirmadas);
  await instalacoes.salvarProgresso(id, etapaAtual, confirmadas);
  return { id, etapaAtual, etapasConfirmadas: confirmadas };
}

export async function concluirInstalacao(id: string): Promise<ResultadoConclusao> {
  const { instalacao, etapas } = await carregarParaAgir(id);

  const pendente = etapas.some((e) => !instalacao.etapasConfirmadas.includes(e.ordem));
  if (pendente) {
    throw new ErroHttp(409, 'ETAPAS_PENDENTES', 'Confirme todas as etapas antes de concluir.');
  }

  await instalacoes.concluir(id);
  return { concluida: true, resumo: etapas.map((e) => ({ ordem: e.ordem, titulo: e.titulo })) };
}
