// Tipos de instalacao. Frente responsavel: B.


// Tipos de instalação e de pergunta ao assistente. Espelham db/schema.sql. Frente: B.

export type OrigemResposta = 'PADRAO' | 'FAQ' | 'IA' | 'ENCAMINHADA';

export interface Instalacao {
  id: string; // UUID gerado pela aplicação (crypto.randomUUID())
  produtoId: number;
  etapaAtual: number;
  // Texto JSON bruto, usa a ORDEM das etapas (não o id). Gravar '[]' ao criar.
  etapasConfirmadas: string;
  iniciadaEm: Date;
  atualizadaEm: Date;
  concluidaEm: Date | null;
}

export interface PerguntaAssistente {
  id: number;
  produtoId: number;
  instalacaoId: string | null;
  faqId: number | null;
  pergunta: string;
  resposta: string;
  origem: OrigemResposta;
  criadaEm: Date;
}
