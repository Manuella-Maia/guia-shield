// Consultas SQL da instalação (progresso anônimo do instalador). Frente: B.
import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';

// Registro já convertido para uso no código: etapasConfirmadas é lista de números
// (ordens das etapas confirmadas), e não o texto JSON bruto do banco.
export interface InstalacaoRegistro {
  id: string;
  produtoId: number;
  etapaAtual: number;
  etapasConfirmadas: number[];
  iniciadaEm: Date;
  atualizadaEm: Date;
  concluidaEm: Date | null;
}

interface LinhaInstalacao extends RowDataPacket {
  id: string;
  produto_id: number;
  etapa_atual: number;
  etapas_confirmadas: string | null;
  iniciada_em: Date;
  atualizada_em: Date;
  concluida_em: Date | null;
}

// Mantém só ordens válidas (inteiros positivos), sem repetição e em ordem crescente
function normalizarOrdens(valor: unknown): number[] {
  if (!Array.isArray(valor)) return [];
  const ordens = valor.filter((n): n is number => Number.isInteger(n) && n > 0);
  return [...new Set(ordens)].sort((a, b) => a - b);
}

// Leitura segura: texto vazio, JSON malformado ou que não seja lista viram []
export function lerEtapasConfirmadas(texto: string | null | undefined): number[] {
  if (!texto) return [];
  try {
    return normalizarOrdens(JSON.parse(texto));
  } catch {
    return [];
  }
}

function paraRegistro(l: LinhaInstalacao): InstalacaoRegistro {
  return {
    id: l.id,
    produtoId: l.produto_id,
    etapaAtual: l.etapa_atual,
    etapasConfirmadas: lerEtapasConfirmadas(l.etapas_confirmadas),
    iniciadaEm: l.iniciada_em,
    atualizadaEm: l.atualizada_em,
    concluidaEm: l.concluida_em,
  };
}

// Cria a instalação com id UUID, etapa atual 1 e nenhuma etapa confirmada.
// O produto precisa existir (senão o MySQL recusa pela chave estrangeira).
export async function criar(produtoId: number): Promise<InstalacaoRegistro> {
  const id = randomUUID();
  await pool.query<ResultSetHeader>(
    `INSERT INTO instalacoes (id, produto_id, etapa_atual, etapas_confirmadas)
     VALUES (?, ?, 1, '[]')`,
    [id, produtoId],
  );
  const criada = await buscarPorId(id);
  if (!criada) throw new Error('Instalação criada, mas não encontrada em seguida.');
  return criada;
}

export async function buscarPorId(id: string): Promise<InstalacaoRegistro | null> {
  const [linhas] = await pool.query<LinhaInstalacao[]>(
    `SELECT id, produto_id, etapa_atual, etapas_confirmadas, iniciada_em, atualizada_em, concluida_em
       FROM instalacoes WHERE id = ?`,
    [id],
  );
  return linhas[0] ? paraRegistro(linhas[0]) : null;
}

// Grava o progresso. Não avisa se o id não existe: o serviço deve chamar buscarPorId antes.
export async function salvarProgresso(
  id: string,
  etapaAtual: number,
  etapasConfirmadas: number[],
): Promise<void> {
  if (!Number.isInteger(etapaAtual) || etapaAtual < 1 || etapaAtual > 255) {
    throw new Error(`etapaAtual inválida: ${etapaAtual}`);
  }
  await pool.query(
    'UPDATE instalacoes SET etapa_atual = ?, etapas_confirmadas = ? WHERE id = ?',
    [etapaAtual, JSON.stringify(normalizarOrdens(etapasConfirmadas)), id],
  );
}

// Marca como concluída. Pode ser chamada de novo: a data da primeira conclusão é mantida.
export async function concluir(id: string): Promise<void> {
  await pool.query('UPDATE instalacoes SET concluida_em = COALESCE(concluida_em, NOW()) WHERE id = ?', [id]);
}