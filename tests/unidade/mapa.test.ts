import { describe, expect, it } from 'vitest';
import {
  formatarMedidaPonto,
  mapaDisponivel,
// @ts-expect-error -- módulo ES do front-end em JS puro
} from '../../public/escolha/mapa.js';

describe('mapa de conexoes', () => {
  it('substitui {tubo} pelo DN escolhido ou por texto padrao', () => {
    expect(formatarMedidaPonto('Entrada {tubo}', 100)).toBe('Entrada Ø 100 mm');
    expect(formatarMedidaPonto('Entrada {tubo}', null)).toBe('Entrada conforme o tubo');
    expect(formatarMedidaPonto('Saída Ø 100 mm', 75)).toBe('Saída Ø 100 mm');
  });

  it('considera mapa indisponivel quando falta imagem ou nao ha pontos', () => {
    expect(mapaDisponivel({ imagem: null }, { pontos: [{ numero: 1 }] })).toBe(false);
    expect(mapaDisponivel({ imagem: '/img/caixa.png' }, { pontos: [] })).toBe(false);
    expect(
      mapaDisponivel({ imagem: '/img/caixa.png' }, { pontos: [{ numero: 1 }] })
    ).toBe(true);
  });
});
