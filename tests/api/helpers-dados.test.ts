import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { encerrarPool, pool } from '../../src/db/conexao';
import { criarProdutoDeTeste, criarUsuarioDeTeste, limparDados } from './helpers/dados';

beforeEach(async () => {
  await limparDados();
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

describe('helper de testes', () => {
  it('cria um produto e limpa depois', async () => {
    const { id } = await criarProdutoDeTeste({ statusGuia: 'PUBLICADO' });
    const [antes] = await pool.query('SELECT id FROM produtos WHERE id = ?', [id]);
    expect(antes).toHaveLength(1);

    await limparDados();
    const [depois] = await pool.query('SELECT id FROM produtos');
    expect(depois).toHaveLength(0);
  });

  it('cria um usuário com a senha em hash', async () => {
    await criarUsuarioDeTeste('teste@ecocaixas.com', 'senha-de-teste');
    const [linhas] = await pool.query('SELECT senha_hash FROM usuarios WHERE email = ?', ['teste@ecocaixas.com']);
    const hash = (linhas as { senha_hash: string }[])[0].senha_hash;
    expect(hash).not.toBe('senha-de-teste');
    expect(hash.startsWith('$2')).toBe(true);
  });
});