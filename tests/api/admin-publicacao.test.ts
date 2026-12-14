
// Testes de publicação e despublicação de guias (branch feature/admin-publicacao-api).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { criarApp } from '../../src/app';
import { substituirEtapas } from '../../src/repositories/etapa.repository';
import { buscarPorId } from '../../src/repositories/produto.repository';
import {
  criarProdutoDeTeste,
  criarUsuarioDeTeste,
  limparDados,
} from './helpers/dados';

const app = criarApp();

describe('API Admin - Publicação e Despublicação de Guias', () => {
  const agente = request.agent(app);

  beforeAll(async () => {
    await limparDados();

    const email = 'admin.publicacao@ecocaixas.test';
    const senha = 'SenhaForte123!';

    await criarUsuarioDeTeste(email, senha);

    const login = await agente
      .post('/api/admin/login')
      .send({ email, senha });

    expect(login.status).toBe(200);
  });

  it('recusa publicar e despublicar sem sessão administrativa (401)', async () => {
    const produto = await criarProdutoDeTeste({
      slug: 'caixa-sem-sessao',
      statusGuia: 'RASCUNHO',
    });

    const resPublicar = await request(app).post(
      `/api/admin/produtos/${produto.id}/publicar`,
    );

    const resDespublicar = await request(app).post(
      `/api/admin/produtos/${produto.id}/despublicar`,
    );

    expect(resPublicar.status).toBe(401);
    expect(resDespublicar.status).toBe(401);
  });

  it('retorna 404 NAO_ENCONTRADO para produto inexistente', async () => {
    const resPublicar = await agente.post(
      '/api/admin/produtos/999999/publicar',
    );
    const resDespublicar = await agente.post(
      '/api/admin/produtos/999999/despublicar',
    );

    expect(resPublicar.status).toBe(404);
    expect(resPublicar.body.erro.codigo).toBe('NAO_ENCONTRADO');

    expect(resDespublicar.status).toBe(404);
    expect(resDespublicar.body.erro.codigo).toBe('NAO_ENCONTRADO');
  });

  it('recusa publicar guia sem etapas com 422 GUIA_INCOMPLETO e mantém RASCUNHO', async () => {
    const produto = await criarProdutoDeTeste({
      slug: 'caixa-sem-etapas',
      statusGuia: 'RASCUNHO',
    });

    const resposta = await agente.post(
      `/api/admin/produtos/${produto.id}/publicar`,
    );

    console.log(
      'ERRO PUBLICAÇÃO SEM ETAPAS:',
      JSON.stringify(resposta.body, null, 2),
    );

    expect(resposta.status).toBe(422);
    expect(resposta.body.erro.codigo).toBe('GUIA_INCOMPLETO');
    expect(Array.isArray(resposta.body.erro.pendencias)).toBe(true);
    expect(resposta.body.erro.pendencias.length).toBeGreaterThan(0);

    const produtoBanco = await buscarPorId(produto.id);
    expect(produtoBanco?.statusGuia).toBe('RASCUNHO');
  });

  it('recusa publicar guia com etapa crítica sem checklist com 422 GUIA_INCOMPLETO', async () => {
    const produto = await criarProdutoDeTeste({
      slug: 'caixa-critica-sem-checklist',
      statusGuia: 'RASCUNHO',
    });

    await substituirEtapas(produto.id, [
      {
        titulo: 'Conferir vedação principal',
        texto: 'Encaixe o anel de borracha na bolsa de entrada.',
        alerta: 'Verifique vazamentos antes de fechar a vala.',
        critica: true,
        imagem: 'etapa1.webp',
        checklist: [],
      },
    ]);

    const resposta = await agente.post(
      `/api/admin/produtos/${produto.id}/publicar`,
    );

    console.log(
      'ERRO ETAPA CRÍTICA:',
      JSON.stringify(resposta.body, null, 2),
    );

    expect(resposta.status).toBe(422);
    expect(resposta.body.erro.codigo).toBe('GUIA_INCOMPLETO');
    expect(Array.isArray(resposta.body.erro.pendencias)).toBe(true);
    expect(resposta.body.erro.pendencias.length).toBeGreaterThan(0);

    const produtoBanco = await buscarPorId(produto.id);
    expect(produtoBanco?.statusGuia).toBe('RASCUNHO');
  });

  it('publica guia completo (200), avisa etapa sem imagem e preserva dados técnicos', async () => {
    const produto = await criarProdutoDeTeste({
      slug: 'caixa-completa-publicar',
      statusGuia: 'RASCUNHO',
    });

    await substituirEtapas(produto.id, [
      {
        titulo: 'Preparar base',
        texto: 'Nivele o fundo da escavação com camada de areia.',
        alerta: null,
        critica: false,
        imagem: null,
        checklist: ['Base nivelada'],
      },
      {
        titulo: 'Conectar tubulação',
        texto: 'Encaixe o tubo até o batente interno.',
        alerta: 'Não force o anel de vedação.',
        critica: true,
        imagem: 'etapa2.webp',
        checklist: ['Anel lubrificado', 'Tubo encaixado até o fim'],
      },
    ]);

    const antes = await buscarPorId(produto.id);
    expect(antes).not.toBeNull();

    const resposta = await agente.post(
      `/api/admin/produtos/${produto.id}/publicar`,
    );

    expect(resposta.status).toBe(200);
    expect(resposta.body.statusGuia).toBe('PUBLICADO');
    expect(Array.isArray(resposta.body.avisos)).toBe(true);
    expect(resposta.body.avisos.length).toBeGreaterThan(0);

    const depois = await buscarPorId(produto.id);
    expect(depois?.statusGuia).toBe('PUBLICADO');

    // Garante que somente o status mudou e nenhum dado técnico foi alterado
    expect(depois?.slug).toBe(antes?.slug);
    expect(depois?.nome).toBe(antes?.nome);
    expect(depois?.categoria).toBe(antes?.categoria);
    expect(depois?.sistema).toBe(antes?.sistema);
    expect(depois?.carga).toBe(antes?.carga);
    expect(depois?.dnMin).toBe(antes?.dnMin);
    expect(depois?.dnMax).toBe(antes?.dnMax);
    expect(depois?.entradasMax).toBe(antes?.entradasMax);
    expect(depois?.medidaInterna).toBe(antes?.medidaInterna);
    expect(depois?.pesoKg).toBe(antes?.pesoKg);
  });

  it('despublica guia publicado (200) alterando somente o status para RASCUNHO', async () => {
    const produto = await criarProdutoDeTeste({
      slug: 'caixa-para-despublicar',
      statusGuia: 'PUBLICADO',
    });

    const antes = await buscarPorId(produto.id);
    expect(antes?.statusGuia).toBe('PUBLICADO');

    const resposta = await agente.post(
      `/api/admin/produtos/${produto.id}/despublicar`,
    );

    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ statusGuia: 'RASCUNHO' });

    const depois = await buscarPorId(produto.id);
    expect(depois?.statusGuia).toBe('RASCUNHO');
    expect(depois?.slug).toBe(antes?.slug);
    expect(depois?.nome).toBe(antes?.nome);
    expect(depois?.pesoKg).toBe(antes?.pesoKg);
  });
});
