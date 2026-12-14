import fs from 'node:fs/promises';
import path from 'node:path';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { criarApp } from '../../src/app';
import { pool } from '../../src/db/conexao';
import * as ia from '../../src/ia/criarProvedorIA';

const app = criarApp();

interface PerguntaRegistradaRow extends RowDataPacket {
  id: number;
  produto_id: number;
  instalacao_id: string | null;
  faq_id: number | null;
  pergunta: string;
  resposta: string;
  origem: string;
}

const ARQUIVO_MANUAL_TESTE = 'manual-teste-assistente.txt';
const CAMINHO_MANUAL_TESTE = path.resolve(
  process.cwd(),
  'uploads',
  'manuais',
  ARQUIVO_MANUAL_TESTE,
);
const TEXTO_MANUAL_TESTE =
  'Para vedar a tampa corretamente, aplique silicone neutro em toda a borda externa antes de pressionar.';

describe('POST /api/assistente/perguntas', () => {
  let produtoId = 0;
  let faqTesteId = 0;

  beforeAll(async () => {
    await fs.mkdir(path.dirname(CAMINHO_MANUAL_TESTE), { recursive: true });
    await fs.writeFile(CAMINHO_MANUAL_TESTE, TEXTO_MANUAL_TESTE, 'utf-8');

    const [resProduto] = await pool.query<ResultSetHeader>(
      `INSERT INTO produtos (
        slug, nome, categoria, sistema, carga,
        dn_min, dn_max, entradas_max, medida_interna, peso_kg,
        manual_arquivo, manual_texto
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `produto-teste-assistente-${Date.now()}`,
        'Caixa de Inspeção Teste',
        'Caixas',
        'ESGOTO',
        'PEDESTRE',
        50,
        100,
        3,
        '300x300x400 mm',
        4.5,
        ARQUIVO_MANUAL_TESTE,
        TEXTO_MANUAL_TESTE,
      ],
    );

    produtoId = resProduto.insertId;

    const [resFaq] = await pool.query<ResultSetHeader>(
      `INSERT INTO faq (produto_id, etapa_ordem, pergunta, palavras_chave, resposta, fonte)
       VALUES (?, NULL, ?, ?, ?, NULL)`,
      [
        produtoId,
        'Posso instalar em area com trafego de veiculos?',
        'veiculos garagem carro caminhonete',
        'Este modelo e indicado apenas para areas de pedestres.',
      ],
    );

    faqTesteId = resFaq.insertId;
  });

  afterAll(async () => {
    vi.restoreAllMocks();

    if (produtoId) {
      // Ordem respeita fk_perguntas_assistente_produto (ON DELETE RESTRICT)
      await pool.query('DELETE FROM perguntas_assistente WHERE produto_id = ?', [produtoId]);
      await pool.query('DELETE FROM faq WHERE produto_id = ?', [produtoId]);
      await pool.query('DELETE FROM produtos WHERE id = ?', [produtoId]);
    }

    await fs.rm(CAMINHO_MANUAL_TESTE, { force: true });
  });

  it('1. responde pela camada PADRAO quando faqId e enviado e registra no banco', async () => {
    const pergunta = 'Posso instalar em area com trafego de veiculos?';

    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId,
        faqId: faqTesteId,
        pergunta,
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      resposta: 'Este modelo e indicado apenas para areas de pedestres.',
      origem: 'PADRAO',
    });

    const [registros] = await pool.query<PerguntaRegistradaRow[]>(
      'SELECT * FROM perguntas_assistente WHERE produto_id = ? AND pergunta = ? ORDER BY id DESC LIMIT 1',
      [produtoId, pergunta],
    );

    expect(registros).toHaveLength(1);
    expect(registros[0].origem).toBe('PADRAO');
    expect(registros[0].faq_id).toBe(faqTesteId);
    expect(registros[0].instalacao_id).toBeNull();
  });

  it('2. responde pela camada FAQ ao encontrar palavra-chave e registra no banco', async () => {
    const pergunta = 'Consigo passar com carro na garagem por cima da caixa?';

    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId,
        pergunta,
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      resposta: 'Este modelo e indicado apenas para areas de pedestres.',
      origem: 'FAQ',
    });

    const [registros] = await pool.query<PerguntaRegistradaRow[]>(
      'SELECT * FROM perguntas_assistente WHERE produto_id = ? AND pergunta = ? ORDER BY id DESC LIMIT 1',
      [produtoId, pergunta],
    );

    expect(registros).toHaveLength(1);
    expect(registros[0].origem).toBe('FAQ');
    expect(registros[0].faq_id).toBe(faqTesteId);
  });

  it('3. responde pela camada IA consultando o manual e registra no banco', async () => {
    const pergunta = 'Como devo vedar a tampa antes de pressionar?';

    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId,
        pergunta,
      });

    expect(res.status).toBe(200);
    expect(res.body.origem).toBe('IA');
    expect(res.body.resposta).toContain('silicone neutro');

    const [registros] = await pool.query<PerguntaRegistradaRow[]>(
      'SELECT * FROM perguntas_assistente WHERE produto_id = ? AND pergunta = ? ORDER BY id DESC LIMIT 1',
      [produtoId, pergunta],
    );

    expect(registros).toHaveLength(1);
    expect(registros[0].origem).toBe('IA');
    expect(registros[0].faq_id).toBeNull();
  });

  it('4. devolve ENCAMINHADA sem erro 500 quando o provedor de IA falha e registra no banco', async () => {
    const pergunta = 'Qual a temperatura maxima suportada pela tubulacao?';

    vi.spyOn(ia, 'criarProvedorIA').mockReturnValueOnce({
      responderPergunta: async () => {
        throw new Error('Falha simulada no provedor de IA');
      },
      gerarRascunho: async () => {
        throw new Error('Falha simulada no provedor de IA');
      },
    });

    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId,
        pergunta,
      });

    expect(res.status).toBe(200);
    expect(res.body.origem).toBe('ENCAMINHADA');
    expect(typeof res.body.resposta).toBe('string');
    expect(res.body.resposta.length).toBeGreaterThan(0);

    const [registros] = await pool.query<PerguntaRegistradaRow[]>(
      'SELECT * FROM perguntas_assistente WHERE produto_id = ? AND pergunta = ? ORDER BY id DESC LIMIT 1',
      [produtoId, pergunta],
    );

    expect(registros).toHaveLength(1);
    expect(registros[0].origem).toBe('ENCAMINHADA');
    expect(registros[0].faq_id).toBeNull();
  });

  it('5. retorna 400 DADOS_INVALIDOS quando a pergunta tem 400 caracteres', async () => {
    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId,
        pergunta: 'a'.repeat(400),
      });

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain('DADOS_INVALIDOS');
  });

  it('6. retorna 404 NAO_ENCONTRADO quando o produto nao existe', async () => {
    const res = await request(app)
      .post('/api/assistente/perguntas')
      .send({
        produtoId: 999999,
        pergunta: 'Como instalar este produto?',
      });

    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).toContain('NAO_ENCONTRADO');
  });
});