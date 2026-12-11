// Provedor via Ollama (IA_MODO=ollama). IMPLEMENTAÇÃO FUTURA. Frente: C.
import type {
  EntradaRascunho,
  PerguntaManual,
  ProvedorIA,
  RascunhoGuia,
  RespostaIA,
} from './provedorIA';

export class ProvedorOllama implements ProvedorIA {
  async responderPergunta(_entrada: PerguntaManual): Promise<RespostaIA> {
    throw new Error('Provedor Ollama ainda não implementado. Use IA_MODO=mock.');
  }

  async gerarRascunho(_entrada: EntradaRascunho): Promise<RascunhoGuia> {
    throw new Error('Provedor Ollama ainda não implementado. Use IA_MODO=mock.');
  }
}