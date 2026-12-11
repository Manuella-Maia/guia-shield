// Leitura do FAQ do produto. Frente: C (usado também pela B). Compartilhado.
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { Faq } from '../models/produto.model';

interface LinhaFaq extends RowDataPacket {
  id: number;
  produto_id: number;
  etapa_ordem: number | null;
  pergunta: string;
  palavras_chave: string;
  resposta: string;
  fonte: string | null;
}

function paraFaq(l: LinhaFaq): Faq {
  return {
    id: l.id,
    produtoId: l.produto_id,
    etapaOrdem: l.etapa_ordem,
    pergunta: l.pergunta,
    palavrasChave: l.palavras_chave,
    resposta: l.resposta,
    fonte: l.fonte,
  };
}

const COLUNAS = 'id, produto_id, etapa_ordem, pergunta, palavras_chave, resposta, fonte';

// Todas as perguntas do produto (usadas para casar a pergunta digitada)
export async function listarFaq(produtoId: number): Promise<Faq[]> {
  const [linhas] = await pool.query<LinhaFaq[]>(
    `SELECT ${COLUNAS} FROM faq WHERE produto_id = ? ORDER BY id`,
    [produtoId],
  );
  return linhas.map(paraFaq);
}

// Perguntas sugeridas de uma etapa (só as ligadas àquela ordem de etapa).
// Mostrar também as gerais (etapa_ordem NULL) é decisão do contrato.
export async function listarFaqDaEtapa(produtoId: number, etapaOrdem: number): Promise<Faq[]> {
  const [linhas] = await pool.query<LinhaFaq[]>(
    `SELECT ${COLUNAS} FROM faq WHERE produto_id = ? AND etapa_ordem = ? ORDER BY id`,
    [produtoId, etapaOrdem],
  );
  return linhas.map(paraFaq);
}