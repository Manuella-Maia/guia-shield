import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool } from '../../src/db/conexao';

const app = criarApp();

afterAll(async () => {
  await encerrarPool();
});

describe('Esqueleto da API', () => {
  it('GET /api/saude responde 200', async () => {
    const res = await request(app).get('/api/saude');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', banco: 'ok' });
  });

  it('GET /api/produtos responde 501 não existente', async () => {
    const res = await request(app).get('/api/produtos');
    expect(res.status).toBe(501);
    expect(res.body.erro.codigo).toBe('NAO_IMPLEMENTADO');
  });

  it('GET /api/produtos responde 501 existente', async () => {
    const res = await request(app).get('/api/produtos');
    expect(res.status).not.toBe(404);
  });

  it('GET /api/admin/produtos sem sessão responde 401', async () => {
    const res = await request(app).get('/api/admin/produtos');
    expect(res.status).toBe(401);
  });

  it('GET /uploads/manuais/qualquer.pdf responde 404', async () => {
    const res = await request(app).get('/uploads/manuais/qualquer.pdf');
    expect(res.status).toBe(404);
  });

  it('GET /guia/abc responde 200 com HTML', async () => {
    const res = await request(app).get('/guia/abc');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });

  it('GET /guia/ABC_invalido responde 404', async () => {
    const res = await request(app).get('/guia/ABC_invalido');
    expect(res.status).toBe(404);
  });

  it('a 6ª tentativa em /api/admin/login responde 429', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await request(app).post('/api/admin/login').send({});
      expect(r.status).not.toBe(429);
    }
    const sexta = await request(app).post('/api/admin/login').send({});
    expect(sexta.status).toBe(429);
    expect(sexta.body.erro.codigo).toBe('MUITAS_REQUISICOES');
  });
});