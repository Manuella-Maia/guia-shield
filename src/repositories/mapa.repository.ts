// Leitura dos pontos do mapa de conexões. Frente: A (compartilhado).
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { MapaPonto } from '../models/produto.model';

interface LinhaPonto extends RowDataPacket {
  id: number;
  produto_id: number;
  numero: number;
  x: string; // DECIMAL chega como texto
  y: string;
  nome: string;
  medida: string;
  encaixe: string;
  dica: string | null;
}

export async function listarPontos(produtoId: number): Promise<MapaPonto[]> {
  const [linhas] = await pool.query<LinhaPonto[]>(
    `SELECT id, produto_id, numero, x, y, nome, medida, encaixe, dica
       FROM mapa_pontos WHERE produto_id = ? ORDER BY numero`,
    [produtoId],
  );
  return linhas.map((l) => ({
    id: l.id,
    produtoId: l.produto_id,
    numero: l.numero,
    x: Number(l.x),
    y: Number(l.y),
    nome: l.nome,
    medida: l.medida, // pode conter o marcador {tubo}
    encaixe: l.encaixe,
    dica: l.dica,
  }));
}