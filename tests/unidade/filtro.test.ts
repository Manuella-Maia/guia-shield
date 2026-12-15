import { describe, expect, it } from 'vitest';
import {
  montarPayloadLeigo,
  montarPayloadTecnico,
  validarSelecaoLeigo,
// @ts-expect-error -- módulo ES do front-end em JS puro
} from '../../public/escolha/filtro.js';

describe('filtro do Guia de Escolha', () => {
  it('bloqueia envio no modo leigo quando ha pergunta visivel sem resposta', () => {
    expect(validarSelecaoLeigo({})).toEqual({
      valido: false,
      mensagem: 'Responda todas as perguntas visíveis para ver a recomendação.',
    });

    expect(
      validarSelecaoLeigo({ instalar: 'GORDURA', local: 'PEDESTRE', canos: 1 })
    ).toEqual({
      valido: false,
      mensagem: 'Responda todas as perguntas visíveis para ver a recomendação.',
    });
  });

  it('aceita modo leigo completo, inclusive dn = null ("nao sei") e eletrica sem dn', () => {
    expect(
      validarSelecaoLeigo({
        instalar: 'GORDURA',
        local: 'PEDESTRE',
        canos: 1,
        dn: null,
      }).valido
    ).toBe(true);

    expect(
      validarSelecaoLeigo({
        instalar: 'ELETRICA',
        local: 'VEICULAR',
        canos: 2,
      }).valido
    ).toBe(true);
  });

  it('monta payload leigo sem campos ocultos e normaliza dn null para eletrica', () => {
    expect(
      montarPayloadLeigo({
        instalar: 'ELETRICA',
        local: 'PEDESTRE',
        canos: '2',
        dn: 100,
      })
    ).toEqual({
      modo: 'leigo',
      instalar: 'ELETRICA',
      local: 'PEDESTRE',
      canos: 2,
      dn: null,
    });
  });

  it('monta payload tecnico omitindo strings vazias e convertendo dn', () => {
    expect(
      montarPayloadTecnico({
        categoria: '  sifonada ',
        sistema: '',
        norma: '  NBR 8160 ',
        dn: '100',
        observacoes: '   ',
      })
    ).toEqual({
      modo: 'tecnico',
      categoria: 'sifonada',
      norma: 'NBR 8160',
      dn: 100,
    });

    expect(montarPayloadTecnico({ dn: '' })).toEqual({
      modo: 'tecnico',
      dn: null,
    });
  });
});
