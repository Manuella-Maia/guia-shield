import mysql from 'mysql2/promise';
import type { PoolConnection } from 'mysql2/promise';
import { env } from '../config/env';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 10,
  // Em desenvolvimento o MySQL é local (127.0.0.1, sem TLS), então aceitamos a troca
  // de chave RSA do caching_sha2_password. Em produção NÃO aceitar: usar TLS (opção ssl).
  allowPublicKeyRetrieval: env.NODE_ENV !== 'production',
});

export async function testarConexao(): Promise<void> {
  await pool.query('SELECT 1');
}

// Abre transação, faz commit se tudo der certo e rollback se houver erro
export async function emTransacao<T>(fn: (conexao: PoolConnection) => Promise<T>): Promise<T> {
  const conexao = await pool.getConnection();
  try {
    await conexao.beginTransaction();
    const resultado = await fn(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function encerrarPool(): Promise<void> {
  await pool.end();
}
