import { describe, expect, it } from 'vitest';
import {
  limparRespostasOcultas,
  obterPerguntasVisiveis,
// @ts-expect-error -- módulo ES do front-end em JS puro
} from '../../public/escolha/visibilidade.js';

describe('visibilidade das perguntas do modo leigo', () => {
  it('exibe apenas a pergunta 1 no estado inicial sem respostas', () => {
    expect(obterPerguntasVisiveis()).toEqual(['instalar']);
    expect(obterPerguntasVisiveis({})).toEqual(['instalar']);
  });

  it('exibe as perguntas progressivamente para sistemas hidráulicos', () => {
    expect(obterPerguntasVisiveis({ instalar: 'GORDURA' })).toEqual([
      'instalar',
      'local',
    ]);
    expect(
      obterPerguntasVisiveis({ instalar: 'GORDURA', local: 'PEDESTRE' })
    ).toEqual(['instalar', 'local', 'canos']);
    expect(
      obterPerguntasVisiveis({ instalar: 'GORDURA', local: 'PEDESTRE', canos: 1 })
    ).toEqual(['instalar', 'local', 'canos', 'dn']);
  });

  it('nao exibe a pergunta de grossura (dn) quando a resposta 1 for eletrica', () => {
    expect(obterPerguntasVisiveis({ instalar: 'ELETRICA' })).not.toContain('dn');
    expect(
      obterPerguntasVisiveis({
        instalar: 'elétrica',
        local: 'PEDESTRE',
        canos: 2,
      })
    ).toEqual(['instalar', 'local', 'canos']);
  });

  it('exibe todas as perguntas quando a resposta for "nao sei"', () => {
    expect(obterPerguntasVisiveis({ instalar: 'NAO_SEI' })).toEqual([
      'instalar',
      'local',
      'canos',
      'dn',
    ]);
    expect(obterPerguntasVisiveis({ instalar: 'não sei' })).toEqual([
      'instalar',
      'local',
      'canos',
      'dn',
    ]);
  });

  it('descarta respostas das perguntas dependentes ao trocar a resposta 1', () => {
    const anteriores = {
      instalar: 'GORDURA',
      local: 'PEDESTRE',
      canos: 2,
      dn: 100,
    };
    const novas = {
      ...anteriores,
      instalar: 'ESGOTO',
    };

    expect(limparRespostasOcultas(novas, anteriores)).toEqual({
      instalar: 'ESGOTO',
    });
  });

  it('remove respostas de perguntas que ficaram ocultas mesmo sem estado anterior', () => {
    expect(
      limparRespostasOcultas({
        instalar: 'ELETRICA',
        local: 'VEICULAR',
        canos: 3,
        dn: 100,
      })
    ).toEqual({
      instalar: 'ELETRICA',
      local: 'VEICULAR',
      canos: 3,
    });
  });

  it('preserva dn igual a null quando "dn" esta visivel', () => {
    expect(
      limparRespostasOcultas({
        instalar: 'GORDURA',
        local: 'PEDESTRE',
        canos: 1,
        dn: null,
      })
    ).toEqual({
      instalar: 'GORDURA',
      local: 'PEDESTRE',
      canos: 1,
      dn: null,
    });
  });
});
