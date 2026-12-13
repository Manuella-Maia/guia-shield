import type { ResultSetHeader } from 'mysql2/promise';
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

const indicadores = () => agente.get('/api/admin/indicadores');

const etapasA: EtapaEntrada[] = [
  { titulo: 'Preparar a vala', texto: 'Escave.', alerta: null, critica: false, imagem: null, checklist: ['Vala com folga'] },
  { titulo: 'Nivelar a base', texto: 'Nivele.', alerta: null, critica: true, imagem: null, checklist: ['Nível conferido'] },
];

// Textos que o usuário "digitou": nada disso pode aparecer na resposta dos indicadores
const DIGITADO_1 = 'DIGITADO-UNICO-AAA meu telefone 99999-0000';
const DIGITADO_2 = 'DIGITADO-UNICO-BBB';
const DIGITADO_3 = 'DIGITADO-UNICO-CCC me liguem no 88888-1111';
const RESPOSTA_1 = 'RESPOSTA-UNICA-AAA';
const RESPOSTA_2 = 'RESPOSTA-UNICA-BBB';
const RESPOSTA_3 = 'RESPOSTA-UNICA-CCC';

async function inserirFaq(produtoId: number, pergunta: string): Promise<number> {
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO faq (produto_id, pergunta, palavras_chave, resposta)
     VALUES (?, ?, 'palavra', 'Resposta do FAQ.')`,
    [produtoId, pergunta],
  );
  return res.insertId;
}

// Cenário do pedido: 2 instalações (1 concluída em 30 min e 1 parada na etapa 2),
// 2 perguntas de FAQ e 1 encaminhada
async function montarCenario() {
  const a = await criarProdutoDeTeste({ slug: 'produto-a', nome: 'Produto A', statusGuia: 'PUBLICADO' });
  const b = await criarProdutoDeTeste({ slug: 'produto-b', nome: 'Produto B' });
  await pool.query('UPDATE produtos SET tempo_estimado_min = 45 WHERE id = ?', [a.id]);
  await substituirEtapas(a.id, etapasA);

  const concluida = await instalacoes.criar(a.id);
  await instalacoes.salvarProgresso(concluida.id, 3, [1, 2]);
  await instalacoes.concluir(concluida.id);
  await pool.query(
    "UPDATE instalacoes SET iniciada_em = '2026-01-01 10:00:00', concluida_em = '2026-01-01 10:30:00' WHERE id = ?",
    [concluida.id],
  );

  const parada = await instalacoes.criar(a.id);
  await instalacoes.salvarProgresso(parada.id, 2, [1]);

  const faqId = await inserirFaq(a.id, 'Como saber se está nivelada?');
  await perguntas.registrar({
    produtoId: a.id,
    instalacaoId: concluida.id,
    faqId,
    pergunta: DIGITADO_1,
    resposta: RESPOSTA_1,
    origem: 'FAQ',
  });
  await perguntas.registrar({
    produtoId: a.id,
    instalacaoId: parada.id,
    faqId,
    pergunta: DIGITADO_2,
    resposta: RESPOSTA_2,
    origem: 'FAQ',
  });
  await perguntas.registrar({
    produtoId: a.id,
    instalacaoId: parada.id,
    pergunta: DIGITADO_3,
    resposta: RESPOSTA_3,
    origem: 'ENCAMINHADA',
  });

  return { a, b, faqId };
}

describe('sem sessão', () => {
  it('dá 401 NAO_AUTENTICADO', async () => {
    const res = await request(app).get('/api/admin/indicadores');
    expect(res.status).toBe(401);
    expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
  });
});

describe('banco vazio', () => {
  it('devolve zeros, taxas null e listas vazias, nunca erro', async () => {
    const res = await indicadores();

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      cartoes: {
        produtos: 0,
        guiasPublicados: 0,
        instalacoesIniciadas: 0,
        instalacoesConcluidas: 0,
        taxaConclusao: null,
        perguntas: 0,
        taxaSemEncaminhamento: null,
      },
      porProduto: [],
      paradasPorEtapa: [],
      perguntasPorOrigem: { PADRAO: 0, FAQ: 0, IA: 0, ENCAMINHADA: 0 },
      duvidasFrequentes: [],
      tempoMedio: [],
    });
  });
});

describe('com dados criados pelo helper', () => {
  it('cada número bate com o cenário', async () => {
    const { a, b, faqId } = await montarCenario();

    const res = await indicadores();
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(
      ['cartoes', 'duvidasFrequentes', 'paradasPorEtapa', 'perguntasPorOrigem', 'porProduto', 'tempoMedio'],
    );

    expect(res.body.cartoes).toEqual({
      produtos: 2,
      guiasPublicados: 1,
      instalacoesIniciadas: 2,
      instalacoesConcluidas: 1,
      taxaConclusao: 0.5,
      perguntas: 3,
      taxaSemEncaminhamento: 0.6667,
    });

    expect(res.body.porProduto).toEqual([
      { produtoId: a.id, slug: 'produto-a', nome: 'Produto A', iniciadas: 2, concluidas: 1, taxaConclusao: 0.5 },
      { produtoId: b.id, slug: 'produto-b', nome: 'Produto B', iniciadas: 0, concluidas: 0, taxaConclusao: null },
    ]);

    expect(res.body.paradasPorEtapa).toEqual([
      { produtoId: a.id, slug: 'produto-a', nome: 'Produto A', etapa: 2, titulo: 'Nivelar a base', quantidade: 1 },
    ]);

    expect(res.body.perguntasPorOrigem).toEqual({ PADRAO: 0, FAQ: 2, IA: 0, ENCAMINHADA: 1 });

    expect(res.body.duvidasFrequentes).toEqual([
      {
        faqId,
        pergunta: 'Como saber se está nivelada?',
        produtoSlug: 'produto-a',
        produtoNome: 'Produto A',
        quantidade: 2,
      },
    ]);

    expect(res.body.tempoMedio).toEqual([
      { produtoId: a.id, slug: 'produto-a', nome: 'Produto A', concluidas: 1, mediaMin: 30, estimadoMin: 45 },
    ]);
  });

  it('o texto digitado pelo usuário e as respostas não aparecem na resposta', async () => {
    await montarCenario();

    const texto = JSON.stringify((await indicadores()).body);
    for (const proibido of [DIGITADO_1, DIGITADO_2, DIGITADO_3, RESPOSTA_1, RESPOSTA_2, RESPOSTA_3, '99999-0000']) {
      expect(texto).not.toContain(proibido);
    }
    // as perguntas encaminhadas aparecem só como número
    expect(texto).toContain('"ENCAMINHADA":1');
  });

  it('dúvidas frequentes: só as 5 mais perguntadas, da maior para a menor', async () => {
    const { id } = await criarProdutoDeTeste({ nome: 'Produto A' });
    for (let n = 1; n <= 6; n++) {
      const faqId = await inserirFaq(id, `Pergunta ${n}`);
      for (let k = 0; k < n; k++) {
        await perguntas.registrar({ produtoId: id, faqId, pergunta: 'digitada', resposta: 'r', origem: 'PADRAO' });
      }
    }

    const res = await indicadores();
    expect(res.body.duvidasFrequentes.map((d: { pergunta: string }) => d.pergunta)).toEqual([
      'Pergunta 6',
      'Pergunta 5',
      'Pergunta 4',
      'Pergunta 3',
      'Pergunta 2',
    ]);
    expect(res.body.duvidasFrequentes.map((d: { quantidade: number }) => d.quantidade)).toEqual([6, 5, 4, 3, 2]);
    expect(res.body.perguntasPorOrigem.PADRAO).toBe(21);
  });

  it('instalação com todas as etapas confirmadas e sem concluir aparece sem título', async () => {
    const { id } = await criarProdutoDeTeste({ nome: 'Produto A' });
    await substituirEtapas(id, etapasA);
    const instalacao = await instalacoes.criar(id);
    await instalacoes.salvarProgresso(instalacao.id, 3, [1, 2]); // total + 1: falta só concluir

    const res = await indicadores();
    expect(res.body.paradasPorEtapa).toEqual([
      expect.objectContaining({ etapa: 3, titulo: null, quantidade: 1 }),
    ]);
    expect(res.body.cartoes.instalacoesConcluidas).toBe(0);
    expect(res.body.cartoes.taxaConclusao).toBe(0);
    expect(res.body.tempoMedio).toEqual([]);
  });
});