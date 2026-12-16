import { describe, expect, it } from 'vitest';
// @ts-expect-error O módulo é JavaScript do front-end; o Vitest executa sua validação diretamente.
import { validarQuantidadeEtapas } from '../../public/admin/views/editor/etapas.js';

describe('validação de quantidade de etapas', () => {
  it('aceita até 30 etapas e rejeita a etapa 31', () => {
    expect(validarQuantidadeEtapas(30)).toBeNull();
    expect(validarQuantidadeEtapas(31))
      .toBe('O guia aceita até 30 etapas. Remova uma etapa antes de adicionar outra.');
  });
});
