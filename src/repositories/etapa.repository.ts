// Leituras de etapas e checklist. Somente leitura: as escritas (frente C)
// entram neste arquivo com aviso à equipe. Frente: B (compartilhado).
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { emTransacao, pool } from '../db/conexao';
import type { ChecklistItem, Etapa } from '../models/etapa.model';

interface LinhaEtapa extends RowDataPacket {
  id: number;
  produto_id: number;
  ordem: number;
  titulo: string;
  texto: string;
  alerta: string | null;
  critica: number; // TINYINT(1)
  imagem: string | null;
}

interface LinhaChecklist extends RowDataPacket {
  id: number;
  etapa_id: number;
  ordem: number;
  texto: string;
}

export interface EtapaComChecklist extends Etapa {
  checklist: ChecklistItem[];
}

function paraEtapa(l: LinhaEtapa): Etapa {
  return {
    id: l.id,
    produtoId: l.produto_id,
    ordem: l.ordem,
    titulo: l.titulo,
    texto: l.texto,
    alerta: l.alerta,
    critica: Boolean(l.critica),
    imagem: l.imagem,
  };
}

function paraItem(l: LinhaChecklist): ChecklistItem {
  return { id: l.id, etapaId: l.etapa_id, ordem: l.ordem, texto: l.texto };
}

export async function listarEtapas(produtoId: number): Promise<Etapa[]> {
  const [linhas] = await pool.query<LinhaEtapa[]>(
    `SELECT id, produto_id, ordem, titulo, texto, alerta, critica, imagem
       FROM etapas WHERE produto_id = ? ORDER BY ordem`,
    [produtoId],
  );
  return linhas.map(paraEtapa);
}

// Todos os itens de checklist do produto, na ordem (etapa, item)
export async function listarChecklist(produtoId: number): Promise<ChecklistItem[]> {
  const [linhas] = await pool.query<LinhaChecklist[]>(
    `SELECT c.id, c.etapa_id, c.ordem, c.texto
       FROM checklist_itens c
       INNER JOIN etapas e ON e.id = c.etapa_id
      WHERE e.produto_id = ?
      ORDER BY e.ordem, c.ordem`,
    [produtoId],
  );
  return linhas.map(paraItem);
}

export async function listarEtapasComChecklist(produtoId: number): Promise<EtapaComChecklist[]> {
  const [etapas, itens] = await Promise.all([listarEtapas(produtoId), listarChecklist(produtoId)]);
  const porEtapa = new Map<number, ChecklistItem[]>();
  for (const item of itens) {
    const lista = porEtapa.get(item.etapaId) ?? [];
    lista.push(item);
    porEtapa.set(item.etapaId, lista);
  }
  return etapas.map((e) => ({ ...e, checklist: porEtapa.get(e.id) ?? [] }));
}

// ---------------------------------------------------------------------------
// Escrita (frente C). Acrescentado pela branch feature/db-repositorios-admin.
// ---------------------------------------------------------------------------

// Uma etapa como a Central envia: o checklist é só a lista de textos.
export interface EtapaEntrada {
  titulo: string; // pode ser '' em rascunho; a validação de preenchimento é na publicação
  texto: string;
  alerta: string | null;
  critica: boolean;
  imagem: string | null;
  checklist: string[];
}

// Troca TODAS as etapas do produto pela lista recebida, numa transação:
// se algo falhar no meio, nada muda. A ordem de cada etapa (e de cada item) é a posição na lista.
// Apagar as etapas apaga o checklist junto (ON DELETE CASCADE).
// Não confere se o produto existe: o serviço deve fazer isso antes e devolver 404.
export async function substituirEtapas(produtoId: number, etapas: EtapaEntrada[]): Promise<void> {
  await emTransacao(async (conexao) => {
    await conexao.query('DELETE FROM etapas WHERE produto_id = ?', [produtoId]);

    for (const [i, etapa] of etapas.entries()) {
      const [res] = await conexao.query<ResultSetHeader>(
        `INSERT INTO etapas (produto_id, ordem, titulo, texto, alerta, critica, imagem)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [produtoId, i + 1, etapa.titulo, etapa.texto, etapa.alerta, etapa.critica ? 1 : 0, etapa.imagem],
      );

      for (const [j, texto] of etapa.checklist.entries()) {
        await conexao.query('INSERT INTO checklist_itens (etapa_id, ordem, texto) VALUES (?, ?, ?)', [
          res.insertId,
          j + 1,
          texto,
        ]);
      }
    }
  });
}