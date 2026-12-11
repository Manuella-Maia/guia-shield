// Interface comum dos provedores de IA. Frente: C.
// Duas operações: responder usando SÓ o manual e gerar rascunho do guia.

export interface PerguntaManual {
  pergunta: string;
  manualTexto: string; // a resposta deve vir somente daqui
  produtoNome: string;
}

export interface RespostaIA {
  // null = o manual não responde: o serviço encaminha à equipe técnica (origem ENCAMINHADA)
  resposta: string | null;
}

export interface EntradaRascunho {
  produtoNome: string;
  manualTexto: string;
}

export interface EtapaRascunho {
  titulo: string;
  texto: string;
  alerta: string | null;
  critica: boolean;
  checklist: string[];
}

export interface FaqRascunho {
  pergunta: string;
  palavrasChave: string; // sem acento, minúsculas, separadas por espaço
  resposta: string;
  fonte: string | null;
}

// O rascunho NUNCA é gravado nem publicado sozinho: o administrador revisa antes.
export interface RascunhoGuia {
  etapas: EtapaRascunho[];
  faq: FaqRascunho[];
}

export interface ProvedorIA {
  responderPergunta(entrada: PerguntaManual): Promise<RespostaIA>;
  gerarRascunho(entrada: EntradaRascunho): Promise<RascunhoGuia>;
}