import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { env } from '../../src/config/env';
import { encerrarPool } from '../../src/db/conexao';
import * as produtos from '../../src/repositories/produto.repository';
import { gerarQrCodePng, montarUrlDoGuia } from '../../src/utils/qrcode';
import { criarProdutoDeTeste, criarUsuarioDeTeste, limparDados } from './helpers/dados';

// O limitador permite 5 logins por arquivo de teste. Este arquivo faz só 1 (no beforeAll)
// e reutiliza a sessão no agente.

const app = criarApp();
const agente = request.agent(app);
const EMAIL = 'admin@teste.com';
const SENHA = 'senha-de-teste-123';
const ASSINATURA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

beforeAll(async () => {
  await limparDados();
  await criarUsuarioDeTeste(EMAIL, SENHA);
  const login = await agente.post('/api/admin/login').send({ email: EMAIL, senha: SENHA });
  expect(login.status).toBe(200);
});

beforeEach(async () => {
  await limparDados();
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

const qr = (id: number | string, consulta = '') => agente.get(`/api/admin/produtos/${id}/qrcode${consulta}`);

describe('montarUrlDoGuia (função pura, sem banco)', () => {
  it('monta exatamente BASE_URL/guia/<slug>, com ou sem barra no final', () => {
    expect(montarUrlDoGuia('caixa-sifonada-40', 'http://localhost:3000')).toBe(
      'http://localhost:3000/guia/caixa-sifonada-40',
    );
    expect(montarUrlDoGuia('abc', 'http://localhost:3000/')).toBe('http://localhost:3000/guia/abc');
    expect(montarUrlDoGuia('abc', 'https://exemplo.com.br')).toBe('https://exemplo.com.br/guia/abc');
    expect(montarUrlDoGuia('abc', 'https://exemplo.com.br/app/')).toBe('https://exemplo.com.br/app/guia/abc');
    expect(montarUrlDoGuia('abc', env.BASE_URL)).toBe(`${env.BASE_URL.replace(/\/+$/, '')}/guia/abc`);
  });

  it('recusa slug fora do padrão', () => {
    const invalidos = ['', 'ABC', 'a_b', 'a b', '../x', 'a/b', 'abc?x=1', 'abc#x', 'á', 'a'.repeat(81)];
    for (const slug of invalidos) {
      expect(() => montarUrlDoGuia(slug, 'http://localhost:3000'), `slug "${slug}"`).toThrow();
    }
    expect(montarUrlDoGuia('a'.repeat(80), 'http://localhost:3000')).toContain('/guia/aaaa');
  });

  it('só aceita http e https e descarta credenciais da base', () => {
    for (const base of ['javascript:alert(1)', 'ftp://exemplo.com', 'file:///etc/passwd', 'texto sem url', '']) {
      expect(() => montarUrlDoGuia('abc', base), `base "${base}"`).toThrow();
    }
    const semCredenciais = montarUrlDoGuia('abc', 'http://usuario:segredo@exemplo.com');
    expect(semCredenciais).toBe('http://exemplo.com/guia/abc');
    expect(semCredenciais).not.toContain('segredo');
  });
});

describe('GET /api/admin/produtos/:id/qrcode', () => {
  it('sem sessão dá 401 antes de validar o id ou procurar o produto', async () => {
    const { id } = await criarProdutoDeTeste({ statusGuia: 'PUBLICADO' });

    for (const alvo of [String(id), '999999', 'abc']) {
      const res = await request(app).get(`/api/admin/produtos/${alvo}/qrcode`);
      expect(res.status, `id ${alvo}`).toBe(401);
      expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    }
  });

  it('guia publicado devolve um PNG com o endereço do guia', async () => {
    const { id, slug } = await criarProdutoDeTeste({ slug: 'guia-qr', statusGuia: 'PUBLICADO' });

    const res = await qr(id);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-disposition']).toBeUndefined();
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect(res.body.subarray(0, 8).equals(ASSINATURA_PNG)).toBe(true);

    // O PNG é idêntico ao gerado para BASE_URL/guia/<slug>: prova qual endereço está dentro do QR
    const esperado = await gerarQrCodePng(montarUrlDoGuia(slug, env.BASE_URL));
    expect(res.body.equals(esperado)).toBe(true);
  });

  it('com ?baixar=1 acrescenta o Content-Disposition de download', async () => {
    const { id } = await criarProdutoDeTeste({ slug: 'guia-qr', statusGuia: 'PUBLICADO' });

    const res = await qr(id, '?baixar=1');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['content-disposition']).toBe('attachment; filename="qr-guia-qr.png"');
  });

  it('o parâmetro ?url= é ignorado: o endereço nunca vem da requisição', async () => {
    const { id, slug } = await criarProdutoDeTeste({ slug: 'guia-qr', statusGuia: 'PUBLICADO' });

    const normal = await qr(id);
    const comUrl = await qr(id, '?url=http://outro.com');
    const comVarios = await qr(id, '?url=javascript:alert(1)&base=http://outro.com');

    for (const res of [comUrl, comVarios]) {
      expect(res.status).toBe(200);
      expect(res.body.equals(normal.body)).toBe(true);
    }
    const esperado = await gerarQrCodePng(montarUrlDoGuia(slug, env.BASE_URL));
    expect(comUrl.body.equals(esperado)).toBe(true);
  });

  it('rascunho dá 409 GUIA_NAO_PUBLICADO, também depois de despublicar', async () => {
    const { id } = await criarProdutoDeTeste({ slug: 'guia-qr' });

    const rascunho = await qr(id);
    expect(rascunho.status).toBe(409);
    expect(rascunho.body.erro.codigo).toBe('GUIA_NAO_PUBLICADO');
    expect(rascunho.headers['content-type']).toMatch(/json/);

    await produtos.atualizarStatusGuia(id, 'PUBLICADO');
    expect((await qr(id)).status).toBe(200);

    await produtos.atualizarStatusGuia(id, 'RASCUNHO');
    expect((await qr(id)).status).toBe(409);
  });

  it('produto inexistente dá 404 e id inválido dá 400', async () => {
    const inexistente = await qr(999999);
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.erro.codigo).toBe('NAO_ENCONTRADO');

    for (const id of ['abc', '0', '-1', '1.5']) {
      const res = await qr(id);
      expect(res.status, `id ${id}`).toBe(400);
      expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    }
  });
});