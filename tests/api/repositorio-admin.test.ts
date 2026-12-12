import type { RowDataPacket } from 'mysql2/promise';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { encerrarPool, pool } from '../../src/db/conexao';
import type { EtapaEntrada } from '../../src/repositories/etapa.repository';
import { listarEtapasComChecklist, substituirEtapas } from '../../src/repositories/etapa.repository';
import type { FaqEntrada } from '../../src/repositories/faq.repository';
import { listarFaq, substituirFaq } from '../../src/repositories/faq.repository';
import * as produtos from '../../src/repositories/produto.repository';
import * as usuarios from '../../src/repositories/usuario.repository';
import { criarProdutoDeTeste, criarUsuarioDeTeste, limparDados } from './helpers/dados';

beforeEach(async () => {
  await limparDados();
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

const etapasA: EtapaEntrada[] = [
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

const faqA: FaqEntrada[] = [
  {
    etapaOrdem: null,
    pergunta: 'Posso instalar em área de carro?',
    palavrasChave: 'carro garagem veicular',
    resposta: 'Não. Este modelo é indicado para pedestres.',
    fonte: null,
  },
  {
    etapaOrdem: 2,
    pergunta: 'Como saber se está nivelada?',
    palavrasChave: 'nivel nivelar',
    resposta: 'Use o nível de bolha.',
    fonte: 'Manual, seção 3',
  },
];

async function contarChecklist(produtoId: number): Promise<number> {
  const [linhas] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total
       FROM checklist_itens c INNER JOIN etapas e ON e.id = c.etapa_id
      WHERE e.produto_id = ?`,
    [produtoId],
  );
  return Number(linhas[0].total);
}

describe('repositório de usuário', () => {
  it('buscarPorEmail devolve o hash; buscarPorId não devolve', async () => {
    const { id } = await criarUsuarioDeTeste('admin@teste.com', 'senha-forte-123');

    const porEmail = await usuarios.buscarPorEmail('admin@teste.com');
    expect(porEmail?.id).toBe(id);
    expect(porEmail?.perfil).toBe('admin');
    expect(porEmail?.senhaHash.startsWith('$2')).toBe(true);

    const porId = await usuarios.buscarPorId(id);
    expect(porId?.email).toBe('admin@teste.com');
    expect(porId).not.toHaveProperty('senhaHash');

    expect(await usuarios.buscarPorEmail('naoexiste@teste.com')).toBeNull();
    expect(await usuarios.buscarPorId(999999)).toBeNull();
  });
});

describe('repositório de produto (escrita)', () => {
  it('atualizarStatusGuia troca só o status e recusa valor inválido', async () => {
    const { id, slug } = await criarProdutoDeTeste({
      slug: 'produto-status-teste',
      sistema: 'ESGOTO',
      carga: 'VEICULAR',
      dnMin: 75,
      dnMax: 150,
      entradasMax: 3,
      pesoKg: 80.5,
    });

    await produtos.atualizarStatusGuia(id, 'PUBLICADO');
    const publicado = await produtos.buscarPorId(id);
    expect(publicado?.statusGuia).toBe('PUBLICADO');
    // dados técnicos e slug continuam iguais
    expect(publicado?.slug).toBe(slug);
    expect(publicado?.sistema).toBe('ESGOTO');
    expect(publicado?.carga).toBe('VEICULAR');
    expect(publicado?.dnMin).toBe(75);
    expect(publicado?.dnMax).toBe(150);
    expect(publicado?.entradasMax).toBe(3);
    expect(publicado?.pesoKg).toBe(80.5);

    await produtos.atualizarStatusGuia(id, 'RASCUNHO');
    expect((await produtos.buscarPorId(id))?.statusGuia).toBe('RASCUNHO');

    await expect(produtos.atualizarStatusGuia(id, 'QUALQUER' as unknown as 'RASCUNHO')).rejects.toThrow();
  });
});

describe('repositório de etapas (escrita)', () => {
  it('substituirEtapas grava etapas e checklist na ordem e troca o que existia', async () => {
    const { id } = await criarProdutoDeTeste();
    const outro = await criarProdutoDeTeste();
    await substituirEtapas(outro.id, etapasA);

    await substituirEtapas(id, etapasA);
    const lista = await listarEtapasComChecklist(id);
    expect(lista.map((e) => e.ordem)).toEqual([1, 2]);
    expect(lista.map((e) => e.titulo)).toEqual(['Preparar a vala', 'Nivelar a base']);
    expect(lista[0].critica).toBe(false);
    expect(lista[1].critica).toBe(true);
    expect(lista[1].alerta).toBe('Peça pesada: use duas pessoas.');
    expect(lista[1].imagem).toBe('sifonada-etapa-2.webp');
    expect(lista[0].checklist.map((c) => c.texto)).toEqual(['Vala com folga', 'Fundo compactado']);
    expect(lista[0].checklist.map((c) => c.ordem)).toEqual([1, 2]);
    expect(await contarChecklist(id)).toBe(3);

    // Substitui por uma lista menor: o que existia some, inclusive o checklist antigo
    await substituirEtapas(id, [etapasA[1]]);
    const nova = await listarEtapasComChecklist(id);
    expect(nova).toHaveLength(1);
    expect(nova[0].ordem).toBe(1);
    expect(await contarChecklist(id)).toBe(1);

    // Lista vazia apaga tudo
    await substituirEtapas(id, []);
    expect(await listarEtapasComChecklist(id)).toEqual([]);
    expect(await contarChecklist(id)).toBe(0);

    // Outro produto não foi afetado
    expect(await listarEtapasComChecklist(outro.id)).toHaveLength(2);
  });

  it('substituirEtapas desfaz tudo se falhar no meio', async () => {
    const { id } = await criarProdutoDeTeste();
    await substituirEtapas(id, etapasA);

    const comErro: EtapaEntrada[] = [
      { titulo: 'Etapa nova válida', texto: 'ok', alerta: null, critica: false, imagem: null, checklist: ['item novo'] },
      // título nulo: o MySQL recusa (coluna NOT NULL) e a transação inteira volta atrás
      { titulo: null as unknown as string, texto: 'x', alerta: null, critica: false, imagem: null, checklist: [] },
    ];
    await expect(substituirEtapas(id, comErro)).rejects.toThrow();

    const lista = await listarEtapasComChecklist(id);
    expect(lista.map((e) => e.titulo)).toEqual(['Preparar a vala', 'Nivelar a base']);
    expect(await contarChecklist(id)).toBe(3);
  });
});

describe('repositório de FAQ (escrita)', () => {
  it('substituirFaq troca a lista inteira', async () => {
    const { id } = await criarProdutoDeTeste();

    await substituirFaq(id, faqA);
    const lista = await listarFaq(id);
    expect(lista.map((f) => f.pergunta)).toEqual(['Posso instalar em área de carro?', 'Como saber se está nivelada?']);
    expect(lista.map((f) => f.etapaOrdem)).toEqual([null, 2]);
    expect(lista[1].fonte).toBe('Manual, seção 3');

    await substituirFaq(id, [faqA[1]]);
    expect(await listarFaq(id)).toHaveLength(1);

    await substituirFaq(id, []);
    expect(await listarFaq(id)).toEqual([]);
  });

  it('substituirFaq desfaz tudo se falhar no meio', async () => {
    const { id } = await criarProdutoDeTeste();
    await substituirFaq(id, faqA);

    const comErro: FaqEntrada[] = [
      { etapaOrdem: null, pergunta: 'Pergunta nova', palavrasChave: 'nova', resposta: 'ok', fonte: null },
      // pergunta nula: o MySQL recusa (coluna NOT NULL) e tudo volta atrás
      { etapaOrdem: null, pergunta: null as unknown as string, palavrasChave: 'x', resposta: 'x', fonte: null },
    ];
    await expect(substituirFaq(id, comErro)).rejects.toThrow();

    const lista = await listarFaq(id);
    expect(lista.map((f) => f.pergunta)).toEqual(['Posso instalar em área de carro?', 'Como saber se está nivelada?']);
  });
});