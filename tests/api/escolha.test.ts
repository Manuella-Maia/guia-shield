
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { criarApp } from '../../src/app';
import * as produtoRepository from '../../src/repositories/produto.repository';
import * as mapaRepository from '../../src/repositories/mapa.repository';
import type { Produto, MapaPonto } from '../../src/models/produto.model';

// Os repositórios são simulados para os testes não dependerem do seed.
vi.mock('../../src/repositories/produto.repository', () => ({
  listar: vi.fn(),
  buscarPorSlug: vi.fn(),
}));

vi.mock('../../src/repositories/mapa.repository', () => ({
  listarPontos: vi.fn(),
}));

const app = criarApp();

// Produtos fictícios usados nos testes.
const produtoEsgoto = {
  id: 1,
  slug: 'caixa-passagem-40',
  nome: 'Caixa de Passagem 40',
  categoria: 'passagem',
  sistema: 'ESGOTO',
  carga: 'PEDESTRE',
  dnMin: 50,
  dnMax: 100,
  entradasMax: 3,
  medidaInterna: '40x40x40 cm',
  pesoKg: 45,
  norma: 'NBR 8160 (exemplo)',
  tempoEstimadoMin: 60,
  motivoRecomendacao: 'Reúne e direciona tubos de esgoto.',
  imagem: 'caixa-passagem-40.webp',
  imagemMapa: 'caixa-passagem-40-mapa.webp',
  pecas: [],
  ferramentas: [],
  manualArquivo: null,
  manualTexto: null,
  statusGuia: 'RASCUNHO',
} as unknown as Produto;

const produtoPesado = {
  ...produtoEsgoto,
  id: 2,
  slug: 'caixa-passagem-60-reforcada',
  nome: 'Caixa de Passagem 60 Reforçada',
  carga: 'VEICULAR',
  dnMin: 100,
  dnMax: 150,
  entradasMax: 4,
  pesoKg: 120,
  imagemMapa: null,
} as unknown as Produto;

const produtoSifonada = {
  ...produtoEsgoto,
  id: 3,
  slug: 'caixa-sifonada-40',
  nome: 'Caixa Sifonada 40',
  categoria: 'sifonada',
  sistema: 'GORDURA',
  carga: 'PEDESTRE',
  entradasMax: 1,
  pesoKg: 60,
} as unknown as Produto;

const pontosMapa: MapaPonto[] = [
  {
    id: 1,
    produtoId: 1,
    numero: 1,
    x: 15,
    y: 35,
    nome: 'Entrada 1',
    medida: '{tubo}',
    encaixe: 'Encaixa na borracha de vedação.',
    dica: 'Limpe a ponta do tubo antes de encaixar.',
  },
  {
    id: 2,
    produtoId: 1,
    numero: 2,
    x: 85,
    y: 50,
    nome: 'Saída',
    medida: '{tubo}',
    encaixe: 'Encaixa na borracha de vedação da parede oposta.',
    dica: 'Mantenha o caimento em direção à rede.',
  },
];

// Limpa as implementações dos mocks antes de cada teste.
beforeEach(() => {
  vi.resetAllMocks();
});

describe('API do Guia de Escolha', () => {
  describe('GET /api/produtos', () => {
    it('retorna 200 e a lista de produtos', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
        produtoSifonada,
      ]);

      const res = await request(app).get('/api/produtos');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toMatchObject({
        slug: 'caixa-passagem-40',
        nome: 'Caixa de Passagem 40',
        sistema: 'ESGOTO',
        guiaPublicado: false,
      });
    });
  });

  describe('POST /api/recomendacoes', () => {
    it('recomenda um produto no modo leigo', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
        produtoPesado,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'leigo',
          instalar: 'ESGOTO',
          local: 'PEDESTRE',
          canos: 2,
          dn: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.geral).toBe(false);
      expect(res.body.produto).toMatchObject({
        slug: 'caixa-passagem-40',
        nome: 'Caixa de Passagem 40',
        pesoKg: 45,
        pesoAlto: false,
      });
      expect(res.body.whatsappUrl).toContain('wa.me/');
    });

    it('recomenda um produto no modo técnico', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
        produtoPesado,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'tecnico',
          sistema: 'ESGOTO',
          categoria: 'passagem',
          norma: 'NBR 8160',
          dn: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.geral).toBe(false);
      expect(res.body.produto.slug).toBe('caixa-passagem-40');
      expect(res.body.dn).toBe(100);
    });

    it('aceita DN null quando o usuário não sabe a grossura do tubo', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'leigo',
          instalar: 'ESGOTO',
          local: 'PEDESTRE',
          canos: 2,
          dn: null,
        });

      expect(res.status).toBe(200);
      expect(res.body.geral).toBe(false);
      expect(res.body.dn).toBeNull();
      expect(res.body.produto.slug).toBe('caixa-passagem-40');
    });

    it('retorna recomendação geral quando nenhum produto é compatível', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
        produtoSifonada,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'tecnico',
          sistema: 'PLUVIAL',
          dn: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.geral).toBe(true);
      expect(res.body.produto).toBeNull();
      expect(res.body.aviso).toBeTruthy();
      expect(res.body.whatsappUrl).toContain('wa.me/');
    });

    it('marca como peso alto quando o produto ultrapassa 80 kg', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoPesado,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'leigo',
          instalar: 'ESGOTO',
          local: 'VEICULAR',
          canos: 2,
          dn: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.produto.pesoKg).toBe(120);
      expect(res.body.produto.pesoAlto).toBe(true);
    });

    it('marca como peso normal quando o produto não ultrapassa 80 kg', async () => {
      vi.mocked(produtoRepository.listar).mockResolvedValue([
        produtoEsgoto,
      ]);

      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'leigo',
          instalar: 'ESGOTO',
          local: 'PEDESTRE',
          canos: 2,
          dn: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.produto.pesoKg).toBe(45);
      expect(res.body.produto.pesoAlto).toBe(false);
    });

    it('retorna 400 DADOS_INVALIDOS quando o corpo é inválido', async () => {
      const res = await request(app)
        .post('/api/recomendacoes')
        .send({
          modo: 'leigo',
          instalar: 'ESGOTO',
          local: 'INVALIDO',
          dn: 100,
        });

      expect(res.status).toBe(400);
      expect(res.body.erro.codigo).toBe('DADOS_INVALIDOS');
    });
  });

  describe('GET /api/produtos/:slug/mapa', () => {
    it('retorna os pontos do mapa e substitui {tubo} pelo DN informado', async () => {
      vi.mocked(produtoRepository.buscarPorSlug).mockResolvedValue(
        produtoEsgoto,
      );

      vi.mocked(mapaRepository.listarPontos).mockResolvedValue(
        pontosMapa,
      );

      const res = await request(app)
        .get('/api/produtos/caixa-passagem-40/mapa?dn=100');

      expect(res.status).toBe(200);
      expect(res.body.pontos).toHaveLength(2);

      expect(res.body.pontos[0]).toMatchObject({
        numero: 1,
        nome: 'Entrada 1',
        medida: 'Ø 100 mm',
      });

      expect(res.body.pontos[1]).toMatchObject({
        numero: 2,
        nome: 'Saída',
        medida: 'Ø 100 mm',
      });
    });

    it('retorna 200 com pontos vazios quando o produto não tem mapa', async () => {
      vi.mocked(produtoRepository.buscarPorSlug).mockResolvedValue(
        produtoPesado,
      );

      vi.mocked(mapaRepository.listarPontos).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/produtos/caixa-passagem-60-reforcada/mapa');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ pontos: [] });
    });

    it('retorna 404 NAO_ENCONTRADO quando o slug não existe', async () => {
      vi.mocked(produtoRepository.buscarPorSlug).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/produtos/produto-inexistente/mapa');

      expect(res.status).toBe(404);
      expect(res.body.erro).toEqual({
        codigo: 'NAO_ENCONTRADO',
        mensagem: 'Recurso não encontrado.',
      });

      expect(mapaRepository.listarPontos).not.toHaveBeenCalled();
    });
  });
});
