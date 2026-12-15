// Coordena a exibição progressiva das perguntas do modo leigo em tempo real.
// Módulo puro (sem DOM e sem rede) para ser importado pela UI e pelo Vitest.

export const ORDEM_PERGUNTAS = ['instalar', 'local', 'canos', 'dn'];

const VALORES_NAO_SEI = new Set(['nao sei', 'nao_sei', 'ns']);

/** Normaliza texto removendo acentos e espaços extras para comparação segura. */
function normalizarTexto(valor) {
  if (typeof valor !== 'string') return '';
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/** Verifica se a pergunta possui um valor preenchido (aceita `null` para DN "não sei"). */
function temValor(valor) {
  return valor !== undefined && valor !== '';
}

function ehEletrica(valor) {
  return normalizarTexto(valor) === 'eletrica';
}

function ehNaoSei(valor) {
  return VALORES_NAO_SEI.has(normalizarTexto(valor));
}

/**
 * Retorna os identificadores das perguntas visíveis no modo leigo,
 * na ordem de exibição, a partir das respostas atuais.
 */
export function obterPerguntasVisiveis(respostas = {}) {
  const dados = respostas ?? {};

  // Pergunta 1 ("instalar") está sempre visível
  if (!temValor(dados.instalar)) {
    return ['instalar'];
  }

  // "Não sei" na pergunta 1 libera todas as perguntas imediatamente
  if (ehNaoSei(dados.instalar)) {
    return [...ORDEM_PERGUNTAS];
  }

  const visiveis = ['instalar', 'local'];

  if (!temValor(dados.local)) {
    return visiveis;
  }

  visiveis.push('canos');

  // Parte elétrica não utiliza seleção de grossura do cano (DN)
  if (ehEletrica(dados.instalar)) {
    return visiveis;
  }

  // "Não sei" em etapas intermediárias ou preenchimento de "canos" exibe "dn"
  if (ehNaoSei(dados.local) || temValor(dados.canos)) {
    visiveis.push('dn');
  }

  return visiveis;
}

/**
 * Remove do objeto de respostas os campos que ficaram ocultos e, quando a
 * resposta 1 ("instalar") muda em relação ao estado anterior, descarta todas
 * as respostas dependentes.
 */
export function limparRespostasOcultas(respostas = {}, respostasAnteriores = null) {
  const atuais = respostas ?? {};
  const trocouPrimeira = Boolean(
    respostasAnteriores && respostasAnteriores.instalar !== atuais.instalar
  );

  // Copia apenas chaves conhecidas e preenchidas; se trocou a 1, mantém só ela
  const base = {};
  for (const chave of ORDEM_PERGUNTAS) {
    if (trocouPrimeira && chave !== 'instalar') continue;
    if (temValor(atuais[chave])) {
      base[chave] = atuais[chave];
    }
  }

  const visiveis = new Set(obterPerguntasVisiveis(base));
  const limpas = {};
  for (const chave of ORDEM_PERGUNTAS) {
    if (visiveis.has(chave) && temValor(base[chave])) {
      limpas[chave] = base[chave];
    }
  }

  return limpas;
}
