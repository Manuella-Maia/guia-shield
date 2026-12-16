import { describe, expect, it } from 'vitest';
// O módulo é JavaScript do front-end; o Vitest executa sua validação diretamente.
// @ts-expect-error A verificação de tipos do backend não gera declarações para os módulos públicos.
import { validarPergunta, validarQuantidadePerguntas } from '../../public/admin/views/editor/faq.js';

const perguntaValida = {
  etapaOrdem: null,
  pergunta: 'Como instalar?',
  palavrasChave: 'instalação, válvula',
  resposta: 'Siga as etapas do guia.',
  fonte: null,
};

describe('validação do FAQ administrativo', () => {
  it('aceita palavras-chave com acentos que o servidor normaliza', () => {
    expect(validarPergunta(perguntaValida)).toEqual([]);
  });

  it('rejeita palavras-chave que ficam vazias após normalização', () => {
    expect(validarPergunta({ ...perguntaValida, palavrasChave: ' , - ! ' }))
      .toContainEqual(['palavrasChave', 'Informe ao menos uma palavra-chave válida (letras ou números).']);
  });

  it('aceita a coleção no limite do contrato e rejeita a pergunta 31', () => {
    expect(validarQuantidadePerguntas(30)).toBeNull();
    expect(validarQuantidadePerguntas(31))
      .toBe('O FAQ aceita até 30 perguntas. Remova uma pergunta antes de adicionar outra.');
  });
});
