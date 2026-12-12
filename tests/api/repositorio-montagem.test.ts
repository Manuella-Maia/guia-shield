import type { RowDataPacket } from 'mysql2/promise';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { encerrarPool, pool } from '../../src/db/conexao';
import * as instalacoes from '../../src/repositories/instalacao.repository';
import * as perguntas from '../../src/repositories/pergunta.repository';
import { criarProdutoDeTeste, limparDados } from './helpers/dados';

beforeEach(async () => {
  await limparDados();
});

afterAll(async () => {
  await limparDados();
  await encerrarPool();
});

describe('repositório de instalação', () => {
  it('cria com id UUID, etapa 1 e nenhuma etapa confirmada', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const criada = await instalacoes.criar(produtoId);

    expect(criada.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(criada.etapaAtual).toBe(1);
    expect(criada.etapasConfirmadas).toEqual([]);
    expect(criada.concluidaEm).toBeNull();

    const buscada = await instalacoes.buscarPorId(criada.id);
    expect(buscada?.produtoId).toBe(produtoId);
  });

  it('devolve null quando o id não existe', async () => {
    expect(await instalacoes.buscarPorId('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('salva o progresso, sem repetição e em ordem', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const { id } = await instalacoes.criar(produtoId);

    await instalacoes.salvarProgresso(id, 3, [2, 1, 2]);

    const salva = await instalacoes.buscarPorId(id);
    expect(salva?.etapaAtual).toBe(3);
    expect(salva?.etapasConfirmadas).toEqual([1, 2]);
  });

  it('conclui e mantém a data da primeira conclusão', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const { id } = await instalacoes.criar(produtoId);

    await instalacoes.concluir(id);
    expect((await instalacoes.buscarPorId(id))?.concluidaEm).toBeInstanceOf(Date);

    // Força uma data antiga e conclui de novo: a data antiga deve permanecer
    await pool.query("UPDATE instalacoes SET concluida_em = '2020-01-01 00:00:00' WHERE id = ?", [id]);
    await instalacoes.concluir(id);
    expect((await instalacoes.buscarPorId(id))?.concluidaEm?.getFullYear()).toBe(2020);
  });

  it('JSON malformado em etapas_confirmadas vira lista vazia', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const { id } = await instalacoes.criar(produtoId);

    await pool.query('UPDATE instalacoes SET etapas_confirmadas = ? WHERE id = ?', ['isto não é json', id]);
    expect((await instalacoes.buscarPorId(id))?.etapasConfirmadas).toEqual([]);

    expect(instalacoes.lerEtapasConfirmadas('{"a":1}')).toEqual([]);
    expect(instalacoes.lerEtapasConfirmadas('[1,"x",-2,3.5,2]')).toEqual([1, 2]);
    expect(instalacoes.lerEtapasConfirmadas(null)).toEqual([]);
  });
});

describe('repositório de perguntas', () => {
  it('registra pergunta sem instalação e sem FAQ', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const id = await perguntas.registrar({
      produtoId,
      pergunta: 'Posso pintar a tampa?',
      resposta: 'Vamos encaminhar sua pergunta à equipe técnica.',
      origem: 'ENCAMINHADA',
    });

    const [linhas] = await pool.query<RowDataPacket[]>(
      'SELECT instalacao_id, faq_id, origem FROM perguntas_assistente WHERE id = ?',
      [id],
    );
    expect(linhas[0].instalacao_id).toBeNull();
    expect(linhas[0].faq_id).toBeNull();
    expect(linhas[0].origem).toBe('ENCAMINHADA');
  });

  it('registra pergunta ligada à instalação e ao FAQ', async () => {
    const { id: produtoId } = await criarProdutoDeTeste();
    const instalacao = await instalacoes.criar(produtoId);
    const [faq] = await pool.query<RowDataPacket[] & { insertId?: number }>(
      `INSERT INTO faq (produto_id, pergunta, palavras_chave, resposta)
       VALUES (?, 'Como nivelar?', 'nivel nivelar', 'Use o nível de bolha.')`,
      [produtoId],
    );
    const faqId = (faq as unknown as { insertId: number }).insertId;

    const id = await perguntas.registrar({
      produtoId,
      instalacaoId: instalacao.id,
      faqId,
      pergunta: 'Como nivelar?',
      resposta: 'Use o nível de bolha.',
      origem: 'FAQ',
    });

    const [linhas] = await pool.query<RowDataPacket[]>(
      'SELECT instalacao_id, faq_id, origem FROM perguntas_assistente WHERE id = ?',
      [id],
    );
    expect(linhas[0].instalacao_id).toBe(instalacao.id);
    expect(linhas[0].faq_id).toBe(faqId);
    expect(linhas[0].origem).toBe('FAQ');
  });
});