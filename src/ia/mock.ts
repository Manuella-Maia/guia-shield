// Provedor simulado (padrão, IA_MODO=mock). Sem rede e sem chave de API. Frente: C.
// Responde com o trecho do manual que mais combina com a pergunta e nunca inventa nada.
import type {
  EntradaRascunho,
  PerguntaManual,
  ProvedorIA,
  RascunhoGuia,
  RespostaIA,
} from './provedorIA';

const PALAVRAS_IGNORADAS = new Set([
  'como', 'qual', 'quais', 'para', 'posso', 'pode', 'podem', 'fazer', 'esta', 'este',
  'essa', 'esse', 'isso', 'sobre', 'onde', 'quando', 'porque', 'minha', 'meu',
  'tenho', 'preciso', 'quero', 'caso', 'ainda', 'tambem', 'entre',
]);

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Palavras relevantes: 4+ letras, sem acento e fora da lista de palavras comuns
function palavras(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 4 && !PALAVRAS_IGNORADAS.has(p));
}

function frases(manual: string): string[] {
  return manual
    .split(/(?<=[.!?])\s+/)
    .map((f) => f.trim())
    .filter((f) => f.length >= 15);
}

export class ProvedorMock implements ProvedorIA {
  async responderPergunta(entrada: PerguntaManual): Promise<RespostaIA> {
    const alvo = new Set(palavras(entrada.pergunta));
    if (alvo.size === 0) return { resposta: null };

    const minimo = Math.min(2, alvo.size);
    let melhor: string | null = null;
    let melhorPontos = 0;

    for (const frase of frases(entrada.manualTexto)) {
      const presentes = new Set(palavras(frase));
      let pontos = 0;
      for (const p of alvo) {
        if (presentes.has(p)) pontos++;
      }
      if (pontos > melhorPontos) {
        melhorPontos = pontos;
        melhor = frase;
      }
    }

    return { resposta: melhorPontos >= minimo ? melhor : null };
  }

  // Rascunho simulado: cada etapa é um trecho do próprio manual (nada é inventado).
  async gerarRascunho(entrada: EntradaRascunho): Promise<RascunhoGuia> {
    const trechos = frases(entrada.manualTexto).slice(0, 5);
    return {
      etapas: trechos.map((texto, i) => ({
        titulo: `Rascunho ${i + 1} (revisar)`,
        texto,
        alerta: null,
        critica: false,
        checklist: ['Conferir esta etapa com o manual do produto'],
      })),
      faq:
        trechos.length === 0
          ? []
          : [
              {
                pergunta: 'Onde encontro as orientações do fabricante?',
                palavrasChave: 'manual orientacao fabricante instrucao',
                resposta:
                  'Consulte o manual do produto. Este texto é um rascunho simulado: revise antes de publicar.',
                fonte: 'Manual (rascunho simulado)',
              },
            ],
    };
  }
}