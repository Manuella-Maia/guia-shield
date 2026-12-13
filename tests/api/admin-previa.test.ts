import type { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool, pool } from '../../src/db/conexao';
import { substituirEtapas, type EtapaEntrada } from '../../src/repositories/etapa.repository';
import * as instalacoes from '../../src/repositories/instalacao.repository';
import * as perguntas from '../../src/repositories/pergunta.repository';
import { criarProdutoDeTeste, criarUsuarioDeTeste, limparDados } from './helpers/dados';

// O limitador permite 5 logins por arquivo de teste. Este arquivo faz só 1 (no beforeAll)
// e reutiliza a sessão no agente.

const app = criarApp();
const agente = request.agent(app);
const EMAIL = 'admin@teste.com';
const SENHA = 'senha-de-teste-123';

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

const etapas: EtapaEntrada[] = [
  {
    titulo: 'Preparar a vala',
    texto: 'Escave com folga.',
    alerta: null,
    critica: false,
    imagem: null,
    checklist: ['Vala com folga'],
  },
  {
    titulo: 'Nivelar a base',
    texto: 'Confira o nível.',
    alerta: 'Peça pesada.',
    critica: true,
    imagem: 'etapa-2.webp',
    checklist: ['Nível frente-fundo', 'Nível lateral'],
  },
];

async function contar(tabela: 'instalacoes' | 'perguntas_assistente'): Promise<number> {
  const [linhas] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM ${tabela}`);
  return Number(linhas[0].total);
}

const previa = (id: number | string) => agente.get(`/api/admin/produtos/${id}/previa`);

describe('sem sessão', () => {
  it('dá 401 antes de validar o id ou procurar o produto', async () => {
    const { id } = await criarProdutoDeTeste();

    for (const alvo of [String(id), '999999', 'abc']) {
      const res = await request(app).get(`/api/admin/produtos/${alvo}/previa`);
      expect(res.status, `id ${alvo}`).toBe(401);
      expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    }
  });
});

describe('prévia de guia em rascunho', () => {
  it('devolve 200 com o guia completo, previa: true e o status', async () => {
    const { id } = await criarProdutoDeTeste({
      nome: 'Guia em rascunho',
      norma: 'NBR 8160',
      pecas: ['Caixa', 'Tampa'],
      ferramentas: ['Pá'],
    });
    await substituirEtapas(id, etapas);

    const res = await previa(id);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(Object.keys(res.body).sort()).toEqual(['etapas', 'ferramentas', 'pecas', 'previa', 'produto', 'statusGuia']);
    expect(Object.keys(res.body.produto).sort()).toEqual([
      'imagem',
      'nome',
      'norma',
      'pesoKg',
      'slug',
      'tempoEstimadoMin',
    ]);
    expect(res.body.previa).toBe(true);
    expect(res.body.statusGuia).toBe('RASCUNHO');
    expect(res.body.produto).toMatchObject({ nome: 'Guia em rascunho', norma: 'NBR 8160', pesoKg: 50 });
    expect(res.body.pecas).toEqual(['Caixa', 'Tampa']);
    expect(res.body.ferramentas).toEqual(['Pá']);
    expect(res.body.etapas).toEqual([
      {
        ordem: 1,
        titulo: 'Preparar a vala',
        texto: 'Escave com folga.',
        alerta: null,
        critica: false,
        imagem: null,
        checklist: [{ ordem: 1, texto: 'Vala com folga' }],
      },
      {
        ordem: 2,
        titulo: 'Nivelar a base',
        texto: 'Confira o nível.',
        alerta: 'Peça pesada.',
        critica: true,
        imagem: 'etapa-2.webp',
        checklist: [
          { ordem: 1, texto: 'Nível frente-fundo' },
          { ordem: 2, texto: 'Nível lateral' },
        ],
      },
    ]);
  });

  it('o guia público do mesmo rascunho continua dando 404', async () => {
    const { id, slug } = await criarProdutoDeTeste();
    await substituirEtapas(id, etapas);

    expect((await previa(id)).status).toBe(200);

    const publico = await request(app).get(`/api/guias/${slug}`);
    expect(publico.status).toBe(404);
    expect(publico.body.erro.codigo).toBe('NAO_ENCONTRADO');
  });

  it('produto sem etapas devolve 200 com a lista vazia', async () => {
    const { id } = await criarProdutoDeTeste();

    const res = await previa(id);
    expect(res.status).toBe(200);
    expect(res.body.etapas).toEqual([]);
    expect(res.body.statusGuia).toBe('RASCUNHO');
  });
});

describe('prévia de guia publicado', () => {
  it('devolve 200 e o mesmo formato do guia público, só com os dois campos a mais', async () => {
    const { id, slug } = await criarProdutoDeTeste({
      statusGuia: 'PUBLICADO',
      pecas: ['Caixa'],
      ferramentas: ['Pá', 'Nível'],
    });
    await substituirEtapas(id, etapas);

    const publico = await request(app).get(`/api/guias/${slug}`);
    const res = await previa(id);
    expect(publico.status).toBe(200);
    expect(res.status).toBe(200);
    expect(res.body.statusGuia).toBe('PUBLICADO');

    const { previa: marcador, statusGuia: status, ...resto } = res.body;
    expect(marcador).toBe(true);
    expect(status).toBe('PUBLICADO');
    expect(resto).toEqual(publico.body);
  });
});

describe('erros e efeitos colaterais', () => {
  it('produto inexistente dá 404 e id inválido dá 400', async () => {
    const inexistente = await previa(999999);
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.erro.codigo).toBe('NAO_ENCONTRADO');

    for (const id of ['abc', '0', '-1', '1.5']) {
      const res = await previa(id);
      expect(res.status, `id ${id}`).toBe(400);
      expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    }
  });

  it('não cria instalação nem registra pergunta', async () => {
    const { id } = await criarProdutoDeTeste();
    await substituirEtapas(id, etapas);
    // Já existe uma de cada, para o teste não passar só porque as tabelas estão vazias
    const instalacao = await instalacoes.criar(id);
    await perguntas.registrar({
      produtoId: id,
      instalacaoId: instalacao.id,
      pergunta: 'Como nivelar?',
      resposta: 'Use o nível de bolha.',
      origem: 'FAQ',
    });

    const antes = { instalacoes: await contar('instalacoes'), perguntas: await contar('perguntas_assistente') };
    expect(antes).toEqual({ instalacoes: 1, perguntas: 1 });

    expect((await previa(id)).status).toBe(200);
    expect((await previa(id)).status).toBe(200);

    expect(await contar('instalacoes')).toBe(antes.instalacoes);
    expect(await contar('perguntas_assistente')).toBe(antes.perguntas);
  });
});