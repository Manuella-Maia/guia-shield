// Consultas SQL de produto (arquivo compartilhado: só muda com aviso à equipe).
// Somente leituras básicas. Frente: A.
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { Produto } from '../models/produto.model';

// manual_texto (LONGTEXT) fica de fora de propósito: é pesado e só a frente C precisa dele.
const COLUNAS = `id, slug, nome, categoria, sistema, carga, dn_min, dn_max, entradas_max,
  medida_interna, peso_kg, norma, tempo_estimado_min, motivo_recomendacao, imagem,
  imagem_mapa, pecas, ferramentas, manual_arquivo, status_guia, criado_em, atualizado_em`;

interface LinhaProduto extends RowDataPacket {
  id: number;
  slug: string;
  nome: string;
  categoria: string;
  sistema: Produto['sistema'];
  carga: Produto['carga'];
  dn_min: number;
  dn_max: number;
  entradas_max: number;
  medida_interna: string;
  peso_kg: string; // DECIMAL chega como string
  norma: string | null;
  tempo_estimado_min: number | null;
  motivo_recomendacao: string | null;
  imagem: string | null;
  imagem_mapa: string | null;
  pecas: string | null;
  ferramentas: string | null;
  manual_arquivo: string | null;
  status_guia: Produto['statusGuia'];
  criado_em: Date;
  atualizado_em: Date;
}

function paraProduto(l: LinhaProduto): Produto {
  return {
    id: l.id,
    slug: l.slug,
    nome: l.nome,
    categoria: l.categoria,
    sistema: l.sistema,
    carga: l.carga,
    dnMin: l.dn_min,
    dnMax: l.dn_max,
    entradasMax: l.entradas_max,
    medidaInterna: l.medida_interna,
    pesoKg: Number(l.peso_kg),
    norma: l.norma,
    tempoEstimadoMin: l.tempo_estimado_min,
    motivoRecomendacao: l.motivo_recomendacao,
    imagem: l.imagem,
    imagemMapa: l.imagem_mapa,
    pecas: l.pecas,
    ferramentas: l.ferramentas,
    manualArquivo: l.manual_arquivo,
    statusGuia: l.status_guia,
    criadoEm: l.criado_em,
    atualizadoEm: l.atualizado_em,
  };
}

export async function buscarPorId(id: number): Promise<Produto | null> {
  const [linhas] = await pool.query<LinhaProduto[]>(
    `SELECT ${COLUNAS} FROM produtos WHERE id = ?`,
    [id],
  );
  return linhas[0] ? paraProduto(linhas[0]) : null;
}

export async function buscarPorSlug(slug: string): Promise<Produto | null> {
  const [linhas] = await pool.query<LinhaProduto[]>(
    `SELECT ${COLUNAS} FROM produtos WHERE slug = ?`,
    [slug],
  );
  return linhas[0] ? paraProduto(linhas[0]) : null;
}

export async function listar(): Promise<Produto[]> {
  const [linhas] = await pool.query<LinhaProduto[]>(
    `SELECT ${COLUNAS} FROM produtos ORDER BY nome`,
  );
  return linhas.map(paraProduto);
}

// Texto do manual (usado só pelo assistente e pela Central). Pesado: ler só quando preciso.
export async function buscarManualTexto(produtoId: number): Promise<string | null> {
  const [linhas] = await pool.query<(RowDataPacket & { manual_texto: string | null })[]>(
    'SELECT manual_texto FROM produtos WHERE id = ?',
    [produtoId],
  );
  return linhas[0]?.manual_texto ?? null;
}

// ---------------------------------------------------------------------------
// Escrita (frente C). Acrescentado pela branch feature/db-repositorios-admin.
// REGRA DO PROJETO: não existe função que altere o slug nem os dados técnicos
// (dn_min, dn_max, peso_kg, sistema, carga, entradas_max). Só o status do guia.
// ---------------------------------------------------------------------------

// Não avisa se o id não existe: o serviço deve chamar buscarPorId antes e devolver 404.
export async function atualizarStatusGuia(id: number, status: Produto['statusGuia']): Promise<void> {
  if (status !== 'RASCUNHO' && status !== 'PUBLICADO') {
    throw new Error(`Status de guia inválido: ${String(status)}`);
  }
  await pool.query('UPDATE produtos SET status_guia = ? WHERE id = ?', [status, id]);
}

export async function resolverInstalacaoId(instalacaoId?: string | null): Promise<string | null> {
  if (!instalacaoId) return null;

  const [linhas] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM instalacoes WHERE id = ? LIMIT 1',
    [instalacaoId],
  );

  return linhas.length > 0 ? instalacaoId : null;
}