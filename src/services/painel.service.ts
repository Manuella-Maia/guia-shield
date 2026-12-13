// Indicadores do painel da Central. Frente: C.
// Só números agregados: nenhum texto digitado pelo usuário passa por aqui.
import type { OrigemResposta } from '../models/instalacao.model';
import * as repo from '../repositories/indicadores.repository';

export interface Indicadores {
  cartoes: {
    produtos: number;
    guiasPublicados: number;
    instalacoesIniciadas: number;
    instalacoesConcluidas: number;
    taxaConclusao: number | null;
    perguntas: number;
    taxaSemEncaminhamento: number | null;
  };
  porProduto: {
    produtoId: number;
    slug: string;
    nome: string;
    iniciadas: number;
    concluidas: number;
    taxaConclusao: number | null;
  }[];
  paradasPorEtapa: {
    produtoId: number;
    slug: string;
    nome: string;
    etapa: number;
    titulo: string | null;
    quantidade: number;
  }[];
  perguntasPorOrigem: Record<OrigemResposta, number>;
  duvidasFrequentes: {
    faqId: number;
    pergunta: string;
    produtoSlug: string;
    produtoNome: string;
    quantidade: number;
  }[];
  tempoMedio: {
    produtoId: number;
    slug: string;
    nome: string;
    concluidas: number;
    mediaMin: number;
    estimadoMin: number | null;
  }[];
}

// Fração de 0 a 1 com 4 casas, ou null quando o divisor é zero (o front mostra "—")
export function fracao(parte: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((parte / total) * 10000) / 10000;
}

export async function obterIndicadores(): Promise<Indicadores> {
  const [geral, porProduto, paradas, porOrigem, duvidas, tempos] = await Promise.all([
    repo.contarGeral(),
    repo.contarPorProduto(),
    repo.listarParadasPorEtapa(),
    repo.contarPerguntasPorOrigem(),
    repo.listarDuvidasFrequentes(5),
    repo.calcularTempoMedio(),
  ]);

  // Sempre as 4 origens, mesmo as que ainda não têm nenhuma pergunta
  const perguntasPorOrigem: Record<OrigemResposta, number> = { PADRAO: 0, FAQ: 0, IA: 0, ENCAMINHADA: 0 };
  for (const linha of porOrigem) perguntasPorOrigem[linha.origem] = linha.quantidade;

  return {
    cartoes: {
      produtos: geral.produtos,
      guiasPublicados: geral.guiasPublicados,
      instalacoesIniciadas: geral.instalacoesIniciadas,
      instalacoesConcluidas: geral.instalacoesConcluidas,
      taxaConclusao: fracao(geral.instalacoesConcluidas, geral.instalacoesIniciadas),
      perguntas: geral.perguntas,
      taxaSemEncaminhamento: fracao(geral.perguntasSemEncaminhamento, geral.perguntas),
    },
    porProduto: porProduto.map((p) => ({ ...p, taxaConclusao: fracao(p.concluidas, p.iniciadas) })),
    paradasPorEtapa: paradas,
    perguntasPorOrigem,
    duvidasFrequentes: duvidas,
    tempoMedio: tempos.map((t) => ({ ...t, mediaMin: Math.round(t.mediaMin * 10) / 10 })),
  };
}