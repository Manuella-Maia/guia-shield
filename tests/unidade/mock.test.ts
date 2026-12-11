import { describe, expect, it } from 'vitest';
import { ProvedorMock } from '../../src/ia/mock';

const manual =
  'Antes de aterrar, faça o teste com água e confirme que não há vazamento. ' +
  'A caixa aceita tubo de entrada com diâmetro entre 50 e 100 mm.';

describe('ProvedorMock', () => {
  const ia = new ProvedorMock();

  it('responde com o trecho do manual quando há correspondência', async () => {
    const r = await ia.responderPergunta({
      pergunta: 'Como faço o teste com água?',
      manualTexto: manual,
      produtoNome: 'Caixa de exemplo',
    });
    expect(r.resposta).toContain('teste com água');
  });

  it('devolve null quando o manual não responde', async () => {
    const r = await ia.responderPergunta({
      pergunta: 'Posso pintar a tampa?',
      manualTexto: manual,
      produtoNome: 'Caixa de exemplo',
    });
    expect(r.resposta).toBeNull();
  });

  it('gera rascunho a partir do manual, com checklist em cada etapa', async () => {
    const r = await ia.gerarRascunho({ produtoNome: 'Caixa de exemplo', manualTexto: manual });
    expect(r.etapas).toHaveLength(2);
    expect(r.etapas.every((e) => e.checklist.length === 1)).toBe(true);
    expect(r.faq).toHaveLength(1);
  });

  it('não gera nada quando não há manual', async () => {
    const r = await ia.gerarRascunho({ produtoNome: 'Caixa de exemplo', manualTexto: '' });
    expect(r.etapas).toEqual([]);
    expect(r.faq).toEqual([]);
  });
});