// Consultas SQL de usuário (administrador da Central). Frente: C.
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/conexao';
import type { Usuario, UsuarioPublico } from '../models/usuario.model';

interface LinhaUsuarioPublica extends RowDataPacket {
  id: number;
  nome: string;
  email: string;
  perfil: string;
  criado_em: Date;
}

interface LinhaUsuario extends LinhaUsuarioPublica {
  senha_hash: string;
}

// ATENÇÃO: devolve o hash da senha. Só o serviço de login deve usar esta função
// e o hash nunca pode sair numa resposta da API.
export async function buscarPorEmail(email: string): Promise<Usuario | null> {
  const [linhas] = await pool.query<LinhaUsuario[]>(
    'SELECT id, nome, email, senha_hash, perfil, criado_em FROM usuarios WHERE email = ?',
    [email],
  );
  const l = linhas[0];
  if (!l) return null;
  return {
    id: l.id,
    nome: l.nome,
    email: l.email,
    senhaHash: l.senha_hash,
    perfil: l.perfil,
    criadoEm: l.criado_em,
  };
}

// Não seleciona o hash de propósito: este é o usuário que pode circular pelo sistema.
export async function buscarPorId(id: number): Promise<UsuarioPublico | null> {
  const [linhas] = await pool.query<LinhaUsuarioPublica[]>(
    'SELECT id, nome, email, perfil, criado_em FROM usuarios WHERE id = ?',
    [id],
  );
  const l = linhas[0];
  if (!l) return null;
  return { id: l.id, nome: l.nome, email: l.email, perfil: l.perfil, criadoEm: l.criado_em };
}
