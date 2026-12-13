import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool } from '../../src/db/conexao';
import { criarUsuarioDeTeste, limparDados } from './helpers/dados';

// ATENÇÃO: o limitador permite 5 chamadas a POST /api/admin/login por arquivo de teste.
// Este arquivo faz exatamente 5 (testes 2, 3, 5 e 6). Para acrescentar um teste que
// faça login, remova outro: a 6ª chamada receberia 429.

const app = criarApp();
const EMAIL = 'admin@teste.com';
const SENHA = 'senha-de-teste-123';

beforeEach(async () => {
  await limparDados();
  await criarUsuarioDeTeste(EMAIL, SENHA);
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

describe('login e logout do administrador', () => {
  it('rota admin sem sessão dá 401', async () => {
    const res = await request(app).get('/api/admin/produtos');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });

  it('login correto devolve só id, nome e email, cria a sessão e não vaza o hash', async () => {
    const agente = request.agent(app);
    const res = await agente.post('/api/admin/login').send({ email: EMAIL, senha: SENHA });

    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(['usuario']);
    expect(Object.keys(res.body.usuario).sort()).toEqual(['email', 'id', 'nome']);
    expect(res.body.usuario.email).toBe(EMAIL);

    const texto = JSON.stringify(res.body).toLowerCase();
    expect(texto).not.toContain('hash');
    expect(texto).not.toContain('$2');
    expect(texto).not.toContain(SENHA);

    const cookie = String(res.headers['set-cookie']).toLowerCase();
    expect(cookie).toContain('ecocaixas.sid=');
    expect(cookie).toContain('httponly');
    expect(cookie).toContain('samesite=strict');

    // Com a sessão, a rota admin deixa de dar 401 (hoje ainda é 501; vira 200 na branch admin-guia-api)
    const comSessao = await agente.get('/api/admin/produtos');
    expect(comSessao.status).not.toBe(401);
  });

  it('logout encerra a sessão e limpa o cookie', async () => {
    const agente = request.agent(app);
    await agente.post('/api/admin/login').send({ email: EMAIL, senha: SENHA });
    expect((await agente.get('/api/admin/produtos')).status).not.toBe(401);

    const res = await agente.post('/api/admin/logout');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(String(res.headers['set-cookie'])).toContain('ecocaixas.sid=;');

    expect((await agente.get('/api/admin/produtos')).status).toBe(401);
  });

  it('logout sem sessão também responde 200', async () => {
    const res = await request(app).post('/api/admin/logout');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('senha errada e e-mail inexistente dão exatamente o mesmo 401', async () => {
    const senhaErrada = await request(app).post('/api/admin/login').send({ email: EMAIL, senha: 'senha-errada' });
    const emailInexistente = await request(app)
      .post('/api/admin/login')
      .send({ email: 'ninguem@teste.com', senha: SENHA });

    expect(senhaErrada.status).toBe(401);
    expect(senhaErrada.body.erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
    expect(emailInexistente.status).toBe(401);
    expect(emailInexistente.body).toEqual(senhaErrada.body);
    expect(senhaErrada.headers['set-cookie']).toBeUndefined();
  });

  it('corpo inválido dá 400 DADOS_INVALIDOS', async () => {
    const res = await request(app).post('/api/admin/login').send({ email: EMAIL });
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
  });
});