import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool, pool } from '../../src/db/conexao';
import { criarProdutoDeTeste, limparDados } from './helpers/dados';

const app = criarApp();

beforeEach(async () => {
  await limparDados();
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

// Etapas criadas direto no banco: o helper mínimo não tem "criarEtapasDeTeste"
async function inserirEtapa(produtoId: number, ordem: number, critica: boolean, itens: string[]): Promise<void> {
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO etapas (produto_id, ordem, titulo, texto, alerta, critica, imagem)
     VALUES (?, ?, ?, ?, NULL, ?, NULL)`,
    [produtoId, ordem, `Etapa ${ordem}`, `Texto da etapa ${ordem}`, critica ? 1 : 0],
  );
  for (const [i, texto] of itens.entries()) {
    await pool.query('INSERT INTO checklist_itens (etapa_id, ordem, texto) VALUES (?, ?, ?)', [
      res.insertId,
      i + 1,
      texto,
    ]);
  }
}

// Guia de teste: etapa 1 normal (1 item), etapa 2 CRÍTICA (2 itens), etapa 3 normal (sem itens)
async function criarGuiaDeTeste(publicado = true) {
  const produto = await criarProdutoDeTeste({
    statusGuia: publicado ? 'PUBLICADO' : 'RASCUNHO',
    pecas: ['Caixa', 'Tampa'],
    ferramentas: ['Pá'],
  });
  await inserirEtapa(produto.id, 1, false, ['Item 1.1']);
  await inserirEtapa(produto.id, 2, true, ['Item 2.1', 'Item 2.2']);
  await inserirEtapa(produto.id, 3, false, []);
  return produto;
}

async function iniciar(slug: string): Promise<string> {
  const res = await request(app).post('/api/instalacoes').send({ slug });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

const confirmar = (id: string, ordem: number | string, itens: unknown = []) =>
  request(app).post(`/api/instalacoes/${id}/etapas/${ordem}/confirmar`).send({ itens });

describe('GET /api/guias/:slug', () => {
  it('devolve o guia publicado só com os campos do contrato', async () => {
    const { slug } = await criarGuiaDeTeste();
    const res = await request(app).get(`/api/guias/${slug}`);

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.produto).sort()).toEqual([
      'imagem',
      'nome',
      'norma',
      'pesoKg',
      'slug',
      'tempoEstimadoMin',
    ]);
    expect(res.body.pecas).toEqual(['Caixa', 'Tampa']);
    expect(res.body.ferramentas).toEqual(['Pá']);
    expect(res.body.etapas).toHaveLength(3);
    expect(res.body.etapas[1].critica).toBe(true);
    expect(res.body.etapas[1].checklist).toEqual([
      { ordem: 1, texto: 'Item 2.1' },
      { ordem: 2, texto: 'Item 2.2' },
    ]);
  });

  it('rascunho e slug inexistente dão 404 NAO_ENCONTRADO', async () => {
    const { slug } = await criarGuiaDeTeste(false);

    const rascunho = await request(app).get(`/api/guias/${slug}`);
    expect(rascunho.status).toBe(404);
    expect(rascunho.body.erro.codigo).toBe('NAO_ENCONTRADO');

    const inexistente = await request(app).get('/api/guias/nao-existe');
    expect(inexistente.status).toBe(404);
  });

  it('JSON malformado em peças e ferramentas vira lista vazia', async () => {
    const { id, slug } = await criarGuiaDeTeste();
    await pool.query("UPDATE produtos SET pecas = 'isto não é json', ferramentas = '{\"a\":1}' WHERE id = ?", [id]);

    const res = await request(app).get(`/api/guias/${slug}`);
    expect(res.status).toBe(200);
    expect(res.body.pecas).toEqual([]);
    expect(res.body.ferramentas).toEqual([]);
  });
});

describe('instalação: iniciar e retomar', () => {
  it('inicia só em guia publicado e valida o corpo', async () => {
    const publicado = await criarGuiaDeTeste(true);
    const rascunho = await criarGuiaDeTeste(false);

    const ok = await request(app).post('/api/instalacoes').send({ slug: publicado.slug });
    expect(ok.status).toBe(201);
    expect(ok.body.etapaAtual).toBe(1);
    expect(ok.body.etapasConfirmadas).toEqual([]);

    expect((await request(app).post('/api/instalacoes').send({ slug: rascunho.slug })).status).toBe(404);
    expect((await request(app).post('/api/instalacoes').send({ slug: 'nao-existe' })).status).toBe(404);

    const invalido = await request(app).post('/api/instalacoes').send({});
    expect(invalido.status).toBe(400);
    expect(invalido.body.erro.codigo).toBe('DADOS_INVALIDOS');
  });

  it('GET: id que não é UUID dá 400, inexistente dá 404, e retoma o progresso', async () => {
    const { slug } = await criarGuiaDeTeste();

    expect((await request(app).get('/api/instalacoes/nao-e-uuid')).status).toBe(400);
    expect((await request(app).get('/api/instalacoes/00000000-0000-4000-8000-000000000000')).status).toBe(404);

    const id = await iniciar(slug);
    expect((await confirmar(id, 1, [1])).status).toBe(200);

    const retomada = await request(app).get(`/api/instalacoes/${id}`);
    expect(retomada.status).toBe(200);
    expect(retomada.body).toEqual({
      id,
      slug,
      etapaAtual: 2,
      etapasConfirmadas: [1],
      concluida: false,
    });
  });
});

describe('confirmar etapa (RF10, validado no servidor)', () => {
  it('pular etapa dá 409 ETAPA_FORA_DE_ORDEM', async () => {
    const { slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);

    const res = await confirmar(id, 2, [1, 2]);
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ETAPA_FORA_DE_ORDEM');
  });

  it('etapa crítica com item faltando dá 422; completa, avança', async () => {
    const { slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);
    expect((await confirmar(id, 1, [])).status).toBe(200); // etapa normal: checklist é opcional

    const incompleta = await confirmar(id, 2, [1]);
    expect(incompleta.status).toBe(422);
    expect(incompleta.body.erro.codigo).toBe('CHECKLIST_INCOMPLETO');

    // nada foi gravado pela tentativa recusada
    expect((await request(app).get(`/api/instalacoes/${id}`)).body.etapasConfirmadas).toEqual([1]);

    const completa = await confirmar(id, 2, [1, 2]);
    expect(completa.status).toBe(200);
    expect(completa.body).toEqual({ id, etapaAtual: 3, etapasConfirmadas: [1, 2] });
  });

  it('confirmar duas vezes não duplica', async () => {
    const { slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);

    const primeira = await confirmar(id, 1, [1]);
    const segunda = await confirmar(id, 1, []);
    expect(primeira.body.etapasConfirmadas).toEqual([1]);
    expect(segunda.status).toBe(200);
    expect(segunda.body.etapasConfirmadas).toEqual([1]);

    const [linhas] = await pool.query<RowDataPacket[]>('SELECT etapas_confirmadas FROM instalacoes WHERE id = ?', [id]);
    expect(linhas[0].etapas_confirmadas).toBe('[1]');
  });

  it('ordem, itens e etapa inexistente', async () => {
    const { slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);

    expect((await confirmar(id, 'abc')).status).toBe(400);
    expect((await confirmar(id, 0)).status).toBe(400);
    expect((await confirmar(id, 1, 'x')).status).toBe(400);
    expect((await confirmar(id, 1, [0, -1])).status).toBe(400);
    expect((await request(app).post(`/api/instalacoes/${id}/etapas/1/confirmar`).send({})).status).toBe(400);
    expect((await confirmar('nao-e-uuid', 1)).status).toBe(400);

    expect((await confirmar(id, 99)).status).toBe(404);
    expect((await confirmar('00000000-0000-4000-8000-000000000000', 1)).status).toBe(404);
  });
});

describe('concluir', () => {
  it('com etapa pendente dá 409; com tudo confirmado conclui e devolve o resumo', async () => {
    const { slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);
    await confirmar(id, 1, [1]);
    await confirmar(id, 2, [1, 2]);

    const pendente = await request(app).post(`/api/instalacoes/${id}/concluir`);
    expect(pendente.status).toBe(409);
    expect(pendente.body.erro.codigo).toBe('ETAPAS_PENDENTES');

    const ultima = await confirmar(id, 3, []);
    expect(ultima.body.etapaAtual).toBe(4); // total + 1: tudo confirmado, falta concluir

    const ok = await request(app).post(`/api/instalacoes/${id}/concluir`);
    expect(ok.status).toBe(200);
    expect(ok.body.concluida).toBe(true);
    expect(ok.body.resumo).toEqual([
      { ordem: 1, titulo: 'Etapa 1' },
      { ordem: 2, titulo: 'Etapa 2' },
      { ordem: 3, titulo: 'Etapa 3' },
    ]);

    expect((await request(app).get(`/api/instalacoes/${id}`)).body.concluida).toBe(true);
    // concluir de novo é aceito
    expect((await request(app).post(`/api/instalacoes/${id}/concluir`)).status).toBe(200);
  });

  it('id inválido dá 400 e inexistente dá 404', async () => {
    expect((await request(app).post('/api/instalacoes/nao-e-uuid/concluir')).status).toBe(400);
    expect(
      (await request(app).post('/api/instalacoes/00000000-0000-4000-8000-000000000000/concluir')).status,
    ).toBe(404);
  });
});

describe('guia despublicado no meio da instalação', () => {
  it('GET continua respondendo, mas confirmar e concluir dão 404', async () => {
    const { id: produtoId, slug } = await criarGuiaDeTeste();
    const id = await iniciar(slug);
    await pool.query("UPDATE produtos SET status_guia = 'RASCUNHO' WHERE id = ?", [produtoId]);

    expect((await request(app).get(`/api/instalacoes/${id}`)).status).toBe(200);

    const conf = await confirmar(id, 1, [1]);
    expect(conf.status).toBe(404);
    expect(conf.body.erro.codigo).toBe('NAO_ENCONTRADO');
    expect((await request(app).post(`/api/instalacoes/${id}/concluir`)).status).toBe(404);
  });
});