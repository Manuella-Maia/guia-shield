import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../../src/app';
import { encerrarPool } from '../../src/db/conexao';
import { substituirEtapas, type EtapaEntrada } from '../../src/repositories/etapa.repository';
import { substituirFaq, type FaqEntrada } from '../../src/repositories/faq.repository';
import * as produtos from '../../src/repositories/produto.repository';
import { criarProdutoDeTeste, criarUsuarioDeTeste, limparDados } from './helpers/dados';

// O limitador permite 5 logins por arquivo de teste. Este arquivo faz só 1 (no beforeAll)
// e reutiliza a sessão no agente. A sessão fica na memória do servidor e não depende da
// linha do usuário no banco, por isso o limparDados() do beforeEach não a derruba.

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

// Dados para montar o estado inicial direto pelos repositórios
const etapasRepo: EtapaEntrada[] = [
  {
    titulo: 'Preparar a vala',
    texto: 'Escave com folga ao redor da caixa.',
    alerta: null,
    critica: false,
    imagem: null,
    checklist: ['Vala com folga', 'Fundo compactado'],
  },
  {
    titulo: 'Nivelar a base',
    texto: 'Confira o nível nos dois sentidos.',
    alerta: 'Peça pesada: use duas pessoas.',
    critica: true,
    imagem: 'sifonada-etapa-2.webp',
    checklist: ['Nível conferido'],
  },
];

const faqRepo: FaqEntrada[] = [
  {
    etapaOrdem: null,
    pergunta: 'Posso instalar em área de carro?',
    palavrasChave: 'carro garagem veicular',
    resposta: 'Não. Este modelo é indicado para pedestres.',
    fonte: null,
  },
];

const etapaBase = { titulo: 'Etapa', texto: 'Texto', alerta: null, critica: false, imagem: null, checklist: ['item'] };
const faqBase = { etapaOrdem: null, pergunta: 'Pergunta?', palavrasChave: 'palavra', resposta: 'Resposta.', fonte: null };

describe('sem sessão', () => {
  it('todas as rotas desta branch dão 401, antes mesmo de validar', async () => {
    const { id } = await criarProdutoDeTeste();
    const respostas = [
      await request(app).get('/api/admin/produtos'),
      await request(app).get(`/api/admin/produtos/${id}`),
      await request(app).put(`/api/admin/produtos/${id}/etapas`).send({}),
      await request(app).put(`/api/admin/produtos/${id}/faq`).send({}),
    ];
    for (const res of respostas) {
      expect(res.status).toBe(401);
      expect(res.body.erro.codigo).toBe('NAO_AUTENTICADO');
    }
  });
});

describe('leitura', () => {
  it('GET /api/admin/produtos devolve uma lista só com os campos do contrato', async () => {
    await criarProdutoDeTeste({ slug: 'produto-b', nome: 'Beta' });
    await criarProdutoDeTeste({ slug: 'produto-a', nome: 'Alfa', statusGuia: 'PUBLICADO' });

    const res = await agente.get('/api/admin/produtos');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'Beta']);
    expect(Object.keys(res.body[0]).sort()).toEqual(
      ['carga', 'categoria', 'id', 'nome', 'sistema', 'slug', 'statusGuia'].sort(),
    );
    expect(res.body[0].statusGuia).toBe('PUBLICADO');
  });

  it('GET /api/admin/produtos/:id devolve dados técnicos, etapas (checklist em texto) e FAQ', async () => {
    const { id, slug } = await criarProdutoDeTeste({
      slug: 'produto-detalhe',
      sistema: 'ESGOTO',
      carga: 'VEICULAR',
      dnMin: 75,
      dnMax: 150,
      entradasMax: 3,
      pesoKg: 80.5,
      norma: 'NBR 8160',
      pecas: ['Caixa', 'Tampa'],
      ferramentas: ['Pá'],
    });
    await substituirEtapas(id, etapasRepo);
    await substituirFaq(id, faqRepo);

    const res = await agente.get(`/api/admin/produtos/${id}`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(['etapas', 'faq', 'produto']);
    expect(Object.keys(res.body.produto).sort()).toEqual(
      [
        'carga', 'categoria', 'dnMax', 'dnMin', 'entradasMax', 'ferramentas', 'id', 'imagem',
        'imagemMapa', 'medidaInterna', 'motivoRecomendacao', 'nome', 'norma', 'pecas', 'pesoKg',
        'sistema', 'slug', 'statusGuia', 'tempoEstimadoMin',
      ].sort(),
    );
    expect(res.body.produto).toMatchObject({
      id,
      slug,
      sistema: 'ESGOTO',
      carga: 'VEICULAR',
      dnMin: 75,
      dnMax: 150,
      entradasMax: 3,
      pesoKg: 80.5,
      norma: 'NBR 8160',
      pecas: ['Caixa', 'Tampa'],
      ferramentas: ['Pá'],
      statusGuia: 'RASCUNHO',
    });
    expect(res.body.etapas).toEqual([
      {
        ordem: 1,
        titulo: 'Preparar a vala',
        texto: 'Escave com folga ao redor da caixa.',
        alerta: null,
        critica: false,
        imagem: null,
        checklist: ['Vala com folga', 'Fundo compactado'],
      },
      {
        ordem: 2,
        titulo: 'Nivelar a base',
        texto: 'Confira o nível nos dois sentidos.',
        alerta: 'Peça pesada: use duas pessoas.',
        critica: true,
        imagem: 'sifonada-etapa-2.webp',
        checklist: ['Nível conferido'],
      },
    ]);
    expect(res.body.faq).toEqual([
      {
        id: expect.any(Number),
        etapaOrdem: null,
        pergunta: 'Posso instalar em área de carro?',
        palavrasChave: 'carro garagem veicular',
        resposta: 'Não. Este modelo é indicado para pedestres.',
        fonte: null,
      },
    ]);
  });

  it('id inválido dá 400 e produto inexistente dá 404', async () => {
    for (const id of ['abc', '0', '-1', '1.5']) {
      const res = await agente.get(`/api/admin/produtos/${id}`);
      expect(res.status, `id ${id}`).toBe(400);
      expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    }

    const inexistente = await agente.get('/api/admin/produtos/999999');
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.erro.codigo).toBe('NAO_ENCONTRADO');
  });
});

describe('PUT /api/admin/produtos/:id/etapas', () => {
  it('grava, normaliza e devolve o mesmo que o GET depois', async () => {
    const { id } = await criarProdutoDeTeste();
    const corpo = {
      etapas: [
        {
          titulo: '  Preparar a vala  ',
          texto: 'Escave com folga.',
          alerta: '',
          critica: false,
          imagem: 'foto-1.webp',
          checklist: ['Vala com folga', ' Fundo compactado '],
        },
        {
          titulo: 'Nivelar',
          texto: 'Confira o nível.',
          alerta: 'Peça pesada.',
          critica: true,
          imagem: null,
          checklist: ['Nível conferido'],
        },
      ],
    };

    const put = await agente.put(`/api/admin/produtos/${id}/etapas`).send(corpo);
    expect(put.status).toBe(200);
    expect(put.body.etapas).toEqual([
      {
        ordem: 1,
        titulo: 'Preparar a vala',
        texto: 'Escave com folga.',
        alerta: null,
        critica: false,
        imagem: 'foto-1.webp',
        checklist: ['Vala com folga', 'Fundo compactado'],
      },
      {
        ordem: 2,
        titulo: 'Nivelar',
        texto: 'Confira o nível.',
        alerta: 'Peça pesada.',
        critica: true,
        imagem: null,
        checklist: ['Nível conferido'],
      },
    ]);

    const get = await agente.get(`/api/admin/produtos/${id}`);
    expect(get.body).toEqual(put.body);
  });

  it('substitui a lista, aceita campos opcionais omitidos e título e texto vazios em rascunho', async () => {
    const { id } = await criarProdutoDeTeste();
    await substituirEtapas(id, etapasRepo);

    const vazia = await agente
      .put(`/api/admin/produtos/${id}/etapas`)
      .send({ etapas: [{ titulo: '', texto: '', critica: false }] });
    expect(vazia.status).toBe(200);
    expect(vazia.body.etapas).toEqual([
      { ordem: 1, titulo: '', texto: '', alerta: null, critica: false, imagem: null, checklist: [] },
    ]);

    const limpa = await agente.put(`/api/admin/produtos/${id}/etapas`).send({ etapas: [] });
    expect(limpa.status).toBe(200);
    expect(limpa.body.etapas).toEqual([]);
  });

  it('corpo inválido dá 400 DADOS_INVALIDOS e não grava nada', async () => {
    const { id } = await criarProdutoDeTeste();
    const invalidos: Array<[string, object]> = [
      ['sem a lista de etapas', {}],
      ['etapas não é lista', { etapas: 'x' }],
      ['sem título', { etapas: [{ texto: 't', critica: false }] }],
      ['título com 121 caracteres', { etapas: [{ ...etapaBase, titulo: 'a'.repeat(121) }] }],
      ['texto com 4001 caracteres', { etapas: [{ ...etapaBase, texto: 'a'.repeat(4001) }] }],
      ['alerta com 301 caracteres', { etapas: [{ ...etapaBase, alerta: 'a'.repeat(301) }] }],
      ['critica não é booleano', { etapas: [{ ...etapaBase, critica: 'sim' }] }],
      ['item de checklist vazio', { etapas: [{ ...etapaBase, checklist: ['   '] }] }],
      ['item com 201 caracteres', { etapas: [{ ...etapaBase, checklist: ['a'.repeat(201)] }] }],
      [
        '16 itens no checklist',
        { etapas: [{ ...etapaBase, checklist: Array.from({ length: 16 }, (_, i) => `item ${i + 1}`) }] },
      ],
      ['31 etapas', { etapas: Array.from({ length: 31 }, () => etapaBase) }],
    ];

    for (const [descricao, corpo] of invalidos) {
      const res = await agente.put(`/api/admin/produtos/${id}/etapas`).send(corpo);
      expect(res.status, descricao).toBe(400);
      expect(res.body.erro.codigo, descricao).toBe('DADOS_INVALIDOS');
    }

    const depois = await agente.get(`/api/admin/produtos/${id}`);
    expect(depois.body.etapas).toEqual([]);
  });

  it('nome de imagem com "../", pasta, maiúscula ou ponto inicial dá 400', async () => {
    const { id } = await criarProdutoDeTeste();
    const proibidas = ['../segredo.png', 'pasta/foto.png', '..', '.oculto', 'FOTO.PNG', 'foto 1.png', '', 'a'.repeat(256)];

    for (const imagem of proibidas) {
      const res = await agente.put(`/api/admin/produtos/${id}/etapas`).send({ etapas: [{ ...etapaBase, imagem }] });
      expect(res.status, `imagem "${imagem.slice(0, 20)}"`).toBe(400);
    }

    for (const imagem of ['foto-1.webp', 'sifonada_etapa.2.webp']) {
      const res = await agente.put(`/api/admin/produtos/${id}/etapas`).send({ etapas: [{ ...etapaBase, imagem }] });
      expect(res.status, imagem).toBe(200);
      expect(res.body.etapas[0].imagem).toBe(imagem);
    }
  });
});

describe('PUT /api/admin/produtos/:id/faq', () => {
  it('normaliza as palavras-chave e devolve o mesmo que o GET depois', async () => {
    const { id } = await criarProdutoDeTeste();
    const corpo = {
      faq: [
        {
          etapaOrdem: null,
          pergunta: '  Como nivelar?  ',
          palavrasChave: 'Nível, NIVELAR; Bolha!!  ',
          resposta: 'Use o nível de bolha.',
          fonte: '',
        },
        {
          etapaOrdem: 2,
          pergunta: 'Qual tubo?',
          palavrasChave: 'Guarda-Chuva  diâmetro',
          resposta: 'Entre 50 e 100 mm.',
          fonte: 'Manual, seção 2',
        },
      ],
    };

    const put = await agente.put(`/api/admin/produtos/${id}/faq`).send(corpo);
    expect(put.status).toBe(200);
    expect(put.body.faq).toEqual([
      {
        id: expect.any(Number),
        etapaOrdem: null,
        pergunta: 'Como nivelar?',
        palavrasChave: 'nivel nivelar bolha',
        resposta: 'Use o nível de bolha.',
        fonte: null,
      },
      {
        id: expect.any(Number),
        etapaOrdem: 2,
        pergunta: 'Qual tubo?',
        palavrasChave: 'guarda chuva diametro',
        resposta: 'Entre 50 e 100 mm.',
        fonte: 'Manual, seção 2',
      },
    ]);

    const get = await agente.get(`/api/admin/produtos/${id}`);
    expect(get.body).toEqual(put.body);
  });

  it('corpo inválido dá 400 DADOS_INVALIDOS', async () => {
    const { id } = await criarProdutoDeTeste();
    const invalidos: Array<[string, object]> = [
      ['sem a lista', {}],
      ['pergunta vazia', { faq: [{ ...faqBase, pergunta: '   ' }] }],
      ['pergunta com 201 caracteres', { faq: [{ ...faqBase, pergunta: 'a'.repeat(201) }] }],
      ['palavras-chave só com símbolos', { faq: [{ ...faqBase, palavrasChave: '!!! ???' }] }],
      ['palavras-chave com 301 caracteres', { faq: [{ ...faqBase, palavrasChave: 'a'.repeat(301) }] }],
      ['resposta vazia', { faq: [{ ...faqBase, resposta: '' }] }],
      ['resposta com 4001 caracteres', { faq: [{ ...faqBase, resposta: 'a'.repeat(4001) }] }],
      ['fonte com 101 caracteres', { faq: [{ ...faqBase, fonte: 'a'.repeat(101) }] }],
      ['etapaOrdem 0', { faq: [{ ...faqBase, etapaOrdem: 0 }] }],
      ['31 itens', { faq: Array.from({ length: 31 }, () => faqBase) }],
    ];

    for (const [descricao, corpo] of invalidos) {
      const res = await agente.put(`/api/admin/produtos/${id}/faq`).send(corpo);
      expect(res.status, descricao).toBe(400);
      expect(res.body.erro.codigo, descricao).toBe('DADOS_INVALIDOS');
    }
  });
});

describe('ordem das verificações e proteções', () => {
  it('produto inexistente dá 404, mas corpo inválido tem prioridade (400)', async () => {
    const etapas = await agente.put('/api/admin/produtos/999999/etapas').send({ etapas: [] });
    expect(etapas.status).toBe(404);
    expect(etapas.body.erro.codigo).toBe('NAO_ENCONTRADO');

    const faq = await agente.put('/api/admin/produtos/999999/faq').send({ faq: [] });
    expect(faq.status).toBe(404);

    const invalido = await agente.put('/api/admin/produtos/999999/etapas').send({});
    expect(invalido.status).toBe(400);
  });

  it('guia publicado recusa edição (409) e nada muda; despublicado volta a aceitar', async () => {
    const { id } = await criarProdutoDeTeste({ statusGuia: 'PUBLICADO' });
    await substituirEtapas(id, etapasRepo);
    await substituirFaq(id, faqRepo);

    const etapas = await agente.put(`/api/admin/produtos/${id}/etapas`).send({ etapas: [] });
    expect(etapas.status).toBe(409);
    expect(etapas.body.erro.codigo).toBe('GUIA_PUBLICADO');

    const faq = await agente.put(`/api/admin/produtos/${id}/faq`).send({ faq: [] });
    expect(faq.status).toBe(409);
    expect(faq.body.erro.codigo).toBe('GUIA_PUBLICADO');

    // corpo inválido ainda vem antes do 409
    expect((await agente.put(`/api/admin/produtos/${id}/etapas`).send({})).status).toBe(400);

    const depois = await agente.get(`/api/admin/produtos/${id}`);
    expect(depois.body.etapas).toHaveLength(2);
    expect(depois.body.faq).toHaveLength(1);

    await produtos.atualizarStatusGuia(id, 'RASCUNHO');
    expect((await agente.put(`/api/admin/produtos/${id}/etapas`).send({ etapas: [] })).status).toBe(200);
  });

  it('campos extras no corpo são ignorados: slug e dados técnicos nunca mudam', async () => {
    const { id, slug } = await criarProdutoDeTeste({
      slug: 'produto-intocado',
      sistema: 'GORDURA',
      carga: 'PEDESTRE',
      dnMin: 50,
      dnMax: 100,
      entradasMax: 1,
      pesoKg: 50,
    });
    const extras = {
      slug: 'invadido',
      nome: 'Invadido',
      sistema: 'ESGOTO',
      carga: 'VEICULAR',
      dnMin: 1,
      dnMax: 999,
      entradasMax: 9,
      pesoKg: 1,
      statusGuia: 'PUBLICADO',
    };

    const etapas = await agente.put(`/api/admin/produtos/${id}/etapas`).send({ ...extras, etapas: [] });
    const faq = await agente.put(`/api/admin/produtos/${id}/faq`).send({ ...extras, faq: [] });
    expect(etapas.status).toBe(200);
    expect(faq.status).toBe(200);

    const produto = await produtos.buscarPorId(id);
    expect(produto).toMatchObject({
      slug,
      sistema: 'GORDURA',
      carga: 'PEDESTRE',
      dnMin: 50,
      dnMax: 100,
      entradasMax: 1,
      pesoKg: 50,
      statusGuia: 'RASCUNHO',
    });
    expect(produto?.nome).not.toBe('Invadido');
  });
});