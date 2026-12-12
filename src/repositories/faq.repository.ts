// Leitura do FAQ do produto. Frente: C (usado também pela B). Compartilhado.
import type { RowDataPacket } from 'mysql2/promise';
import { emTransacao, pool } from '../db/conexao';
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

// ---------------------------------------------------------------------------
// Escrita (frente C). Acrescentado pela branch feature/db-repositorios-admin.
// ---------------------------------------------------------------------------

export interface FaqEntrada {
  etapaOrdem: number | null; // ordem da etapa (não é chave estrangeira)
  pergunta: string;
  palavrasChave: string; // o serviço normaliza (sem acento, minúsculas) antes de chamar
  resposta: string;
  fonte: string | null;
}

// Troca TODO o FAQ do produto pela lista recebida, numa transação (se falhar, nada muda).
// Os ids do FAQ mudam. As perguntas já registradas do assistente continuam no histórico,
// mas perdem o vínculo com o FAQ (faq_id vira NULL pela regra ON DELETE SET NULL).
// Não confere se o produto existe: o serviço deve fazer isso antes.
export async function substituirFaq(produtoId: number, faq: FaqEntrada[]): Promise<void> {
  await emTransacao(async (conexao) => {
    await conexao.query('DELETE FROM faq WHERE produto_id = ?', [produtoId]);

    for (const item of faq) {
      await conexao.query(
        `INSERT INTO faq (produto_id, etapa_ordem, pergunta, palavras_chave, resposta, fonte)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [produtoId, item.etapaOrdem, item.pergunta, item.palavrasChave, item.resposta, item.fonte],
      );
    }
  });
}