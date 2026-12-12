// Registro das perguntas feitas ao assistente virtual. Frente: C (usada só depois de terça).
import type { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { OrigemResposta } from '../models/instalacao.model';

export interface NovaPergunta {
  produtoId: number;
  instalacaoId?: string | null;
  faqId?: number | null;
  pergunta: string; // máximo de 300 caracteres: o serviço valida antes de chamar
  resposta: string;
  origem: OrigemResposta;
}

// Devolve o id da pergunta registrada
export async function registrar(dados: NovaPergunta): Promise<number> {
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO perguntas_assistente (produto_id, instalacao_id, faq_id, pergunta, resposta, origem)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      dados.produtoId,
      dados.instalacaoId ?? null,
      dados.faqId ?? null,
      dados.pergunta,
      dados.resposta,
      dados.origem,
    ],
  );
  return res.insertId;
}