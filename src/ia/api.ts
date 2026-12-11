// Provedor via API externa (IA_MODO=api). IMPLEMENTAÇÃO FUTURA. Frente: C.
import type {
  EntradaRascunho,
  PerguntaManual,
  ProvedorIA,
  RascunhoGuia,
  RespostaIA,
} from './provedorIA';

export class ProvedorApi implements ProvedorIA {
  async responderPergunta(_entrada: PerguntaManual): Promise<RespostaIA> {
    throw new Error('Provedor de API ainda não implementado. Use IA_MODO=mock.');
  }

  async gerarRascunho(_entrada: EntradaRascunho): Promise<RascunhoGuia> {
    throw new Error('Provedor de API ainda não implementado. Use IA_MODO=mock.');
  }
}
