// Helper mínimo para testes de API: cria dados no banco de TESTE e limpa depois.
// Frente: AP (compartilhado). Nunca depende do seed.
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { ResultSetHeader } from 'mysql2/promise';
import { env } from '../../../src/config/env';
import { pool } from '../../../src/db/conexao';

// Trava: recusa rodar fora do banco de teste, para nunca apagar o banco de desenvolvimento
function garantirBancoDeTeste(): void {
  if (env.DB_NAME !== env.DB_NAME_TESTE) {
    throw new Error(
      `Helper de testes recusado: o banco ativo é "${env.DB_NAME}", e não "${env.DB_NAME_TESTE}". ` +
        'Rode os testes com "npm test" (NODE_ENV=test).',
    );
  }
}

export interface OpcoesProduto {
  slug?: string;
  nome?: string;
  categoria?: string;
  sistema?: 'ESGOTO' | 'GORDURA' | 'PLUVIAL' | 'ELETRICO';
  carga?: 'PEDESTRE' | 'VEICULAR';
  dnMin?: number;
  dnMax?: number;
  entradasMax?: number;
  pesoKg?: number;
  norma?: string | null;
  statusGuia?: 'RASCUNHO' | 'PUBLICADO';
  pecas?: string[];
  ferramentas?: string[];
}

export async function criarProdutoDeTeste(opcoes: OpcoesProduto = {}): Promise<{ id: number; slug: string }> {
  garantirBancoDeTeste();
  const slug = opcoes.slug ?? `teste-${randomUUID().slice(0, 8)}`;
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO produtos
       (slug, nome, categoria, sistema, carga, dn_min, dn_max, entradas_max,
        medida_interna, peso_kg, norma, pecas, ferramentas, status_guia)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      opcoes.nome ?? `Produto de teste ${slug}`,
      opcoes.categoria ?? 'sifonada',
      opcoes.sistema ?? 'GORDURA',
      opcoes.carga ?? 'PEDESTRE',
      opcoes.dnMin ?? 50,
      opcoes.dnMax ?? 100,
      opcoes.entradasMax ?? 1,
      '40x40x40 cm',
      opcoes.pesoKg ?? 50,
      opcoes.norma ?? null,
      opcoes.pecas ? JSON.stringify(opcoes.pecas) : null,
      opcoes.ferramentas ? JSON.stringify(opcoes.ferramentas) : null,
      opcoes.statusGuia ?? 'RASCUNHO',
    ],
  );
  return { id: res.insertId, slug };
}

export async function criarUsuarioDeTeste(email: string, senha: string): Promise<{ id: number }> {
  garantirBancoDeTeste();
  const hash = await bcrypt.hash(senha, 4); // custo baixo: só para os testes ficarem rápidos
  const [res] = await pool.query<ResultSetHeader>(
    'INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, ?, ?)',
    ['Usuário de teste', email, hash, 'admin'],
  );
  return { id: res.insertId };
}

// Apaga tudo, na ordem das chaves estrangeiras (filhas antes das mães)
export async function limparDados(): Promise<void> {
  garantirBancoDeTeste();
  const tabelas = [
    'perguntas_assistente',
    'instalacoes',
    'faq',
    'checklist_itens',
    'etapas',
    'mapa_pontos',
    'produtos',
    'usuarios',
  ];
  for (const tabela of tabelas) {
    await pool.query(`DELETE FROM ${tabela}`);
  }
}