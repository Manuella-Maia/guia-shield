// Tabela de rotas da SPA (modulo /admin controla sub-rotas internas por hash)
export const rotas = [
  {
    caminho: "/",
    titulo: "Ecocaixas",
    html: "../index.html",
    modulo: ""
  },

  {
    caminho: "/escolha",
    titulo: "Guia de Escolha - Ecocaixas",
    html: "../escolha/index.html",
    modulo: "../escolha/escolha.js"
  },

  {
    caminho: "/guia/:slug",
    titulo: "Guia de Montagem - Ecocaixas",
    html: "../montagem/guia.html",
    modulo: "../montagem/guia.js"
  },

  {
    caminho: "/admin",
    titulo: "Central Administrativa - Ecocaixas",
    html: "../admin/index.html",
    modulo: "../admin/admin.js"
  },

  // Fallback para qualquer outra rota desconhecida (tela 404 da SPA)
  {
    caminho: "*",
    titulo: "Página não encontrada - Ecocaixas",
    html: "../page404/index.html",
    modulo: "../page404/page404.js"
  }
];

/**
 * Normaliza o pathname antes de comparar com a tabela de rotas:
 * remove query/hash, garante "/" inicial e retira "/" sobrando no final (ex.: "/escolha/" -> "/escolha").
 */
function normalizarCaminho(caminhoBruto) {
  const semHashOuQuery = String(caminhoBruto || "/").split("#")[0].split("?")[0].trim();
  const comBarraInicial = semHashOuQuery.startsWith("/") ? semHashOuQuery : `/${semHashOuQuery}`;

  if (comBarraInicial.length > 1 && comBarraInicial.endsWith("/")) {
    return comBarraInicial.slice(0, -1);
  }

  return comBarraInicial || "/";
}

/**
 * Tenta casar um padrão de rota (ex.: "/guia/:slug") com o caminho normalizado.
 * Retorna um objeto com os parâmetros extraídos (ex.: { slug: "..." }) ou null se não casar.
 */
function casarRota(padraoRota, caminhoAtual) {
  if (padraoRota === caminhoAtual) {
    return {};
  }

  if (!padraoRota.includes(":")) {
    return null;
  }

  const segmentosPadrao = padraoRota.split("/").filter(Boolean);
  const segmentosAtual = caminhoAtual.split("/").filter(Boolean);

  if (segmentosPadrao.length !== segmentosAtual.length) {
    return null;
  }

  const params = {};

  for (let i = 0; i < segmentosPadrao.length; i += 1) {
    const partePadrao = segmentosPadrao[i];
    const parteAtual = segmentosAtual[i];

    if (partePadrao.startsWith(":")) {
      const nomeParam = partePadrao.slice(1);
      try {
        params[nomeParam] = decodeURIComponent(parteAtual);
      } catch {
        return null;
      }
    } else if (partePadrao !== parteAtual) {
      return null;
    }
  }

  return params;
}

/**
 * Resolve o pathname atual para um objeto { rota, params, caminho }
 * compatível com carregarPagina() de carregador.js.
 */
export function resolverRota(caminhoBruto = window.location.pathname) {
  const caminho = normalizarCaminho(caminhoBruto);

  for (const rota of rotas) {
    if (rota.caminho === "*") continue;

    const params = casarRota(rota.caminho, caminho);
    if (params !== null) {
      return { rota, params, caminho };
    }
  }

  const rota404 = rotas.find((rota) => rota.caminho === "*") || null;
  return { rota: rota404, params: {}, caminho };
}
