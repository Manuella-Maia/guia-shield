import { describe, expect, it } from 'vitest';
// @ts-expect-error -- módulo ES do front-end em JS puro
import { classificarEstadoResultado } from '../../public/escolha/resultado.js';

describe('classificacao dos 4 estados do resultado', () => {
  it('retorna "erro" quando houver erro ou resposta ausente', () => {
    expect(classificarEstadoResultado(null, new Error('falha'))).toBe('erro');
    expect(classificarEstadoResultado(undefined)).toBe('erro');
    expect(classificarEstadoResultado({}, { status: 500 })).toBe('erro');
  });

  it('retorna "recomendado" quando geral=false e produto existe', () => {
    expect(
      classificarEstadoResultado({
        geral: false,
        aviso: null,
        justificativa: 'sistema GORDURA',
        dn: 100,
        produto: {
          slug: 'caixa-sifonada',
          nome: 'Caixa Sifonada',
          categoria: 'sifonada',
          medidaInterna: '40x40x40 cm',
          pesoKg: 70,
          norma: null,
          imagem: null,
          pesoAlto: true,
          guiaPublicado: true,
        },
        whatsappUrl: 'https://wa.me/5531988953637',
      })
    ).toBe('recomendado');
  });

  it('retorna "sem_compativel" quando nenhum produto atende aos criterios', () => {
    expect(
      classificarEstadoResultado({
        geral: true,
        aviso: 'Nenhum produto específico atendeu a todos os critérios.',
        justificativa: 'Nenhum produto compatível encontrado para os critérios informados.',
        dn: 150,
        produto: null,
        whatsappUrl: 'https://wa.me/5531988953637',
      })
    ).toBe('sem_compativel');
  });

  it('retorna "orientacao_geral" quando geral=true sem sistema informado', () => {
    expect(
      classificarEstadoResultado({
        geral: true,
        aviso: 'Informe o sistema desejado ou fale com nossa equipe.',
        justificativa: 'Sistema não informado para filtrar um produto específico.',
        dn: null,
        produto: null,
        whatsappUrl: 'https://wa.me/5531988953637',
      })
    ).toBe('orientacao_geral');
  });
});
