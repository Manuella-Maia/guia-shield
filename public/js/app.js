import { carregarPagina } from "./carregador.js";
import { resolverRota } from "./router.js";

// Rotas atendidas diretamente pelo servidor (nunca interceptadas pela SPA)
const PREFIXOS_SERVIDOR = ["/api", "/uploads"];

// Guarda o último pathname normalizado carregado pela SPA para ignorar popstate de hash (ex.: #/login em /admin)
let pathnameAtual = null;
let inicializado = false;

/**
 * Verifica se o clique em um <a> deve ser tratado pela SPA em vez de recarregar o documento.
 */
function deveInterceptarClique(evento, link) {
  if (!link || evento.defaultPrevented) return false;

  // Respeita clique com botão do meio/direito ou atalhos (Ctrl, Cmd, Shift, Alt) para abrir em nova aba
  if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) {
    return false;
  }

  if (link.hasAttribute("download") || (link.target && link.target !== "_self")) {
    return false;
  }

  let urlDestino;
  
  try {
    urlDestino = new URL(link.href, window.location.href);
  } catch {
    return false;
  }

  if (urlDestino.origin !== window.location.origin) {
    return false;
  }

  const ehRotaServidor = PREFIXOS_SERVIDOR.some(
    (prefixo) => urlDestino.pathname === prefixo || urlDestino.pathname.startsWith(`${prefixo}/`),
  );
  if (ehRotaServidor) {
    return false;
  }

  // Mudança apenas de hash na mesma página (como #/login e #/produtos em /admin) fica por conta do módulo da rota
  const mesmoCaminho =
    urlDestino.pathname === window.location.pathname && urlDestino.search === window.location.search;
  if (mesmoCaminho && urlDestino.hash) {
    return false;
  }

  return true;
}

/**
 * Lê a URL atual, resolve a rota e aciona o carregador de páginas.
 */
function aplicarRotaAtual() {
  const { rota, params, caminho } = resolverRota(window.location.pathname);
  pathnameAtual = caminho;
  return carregarPagina({ rota, params, caminho });
}

/**
 * Navega programaticamente para um destino interno usando History API e recarrega a área <main>.
 */
export function navegar(destino, { substituir = false } = {}) {
  const urlDestino = new URL(destino, window.location.origin);
  const caminhoCompleto = `${urlDestino.pathname}${urlDestino.search}${urlDestino.hash}`;
  const caminhoAtual = `${window.location.pathname}${window.location.search}${window.location.hash}`;

  if (caminhoCompleto !== caminhoAtual) {
    if (substituir) {
      history.replaceState(null, "", caminhoCompleto);
    } else {
      history.pushState(null, "", caminhoCompleto);
    }
  }

  return aplicarRotaAtual();
}

/**
 * Delega cliques em links <a> do documento para navegação sem reload.
 */
function aoClicarNoDocumento(evento) {
  const link = evento.target?.closest?.("a[href]");
  if (!deveInterceptarClique(evento, link)) return;

  evento.preventDefault();
  navegar(link.href);
}

/**
 * Trata os botões Voltar e Avançar do navegador sem empilhar novo estado no histórico.
 */
function aoMudarHistorico() {
  const { caminho } = resolverRota(window.location.pathname);

  // Se o pathname não mudou (apenas o #hash em /admin), não recarrega a rota da SPA
  if (caminho === pathnameAtual) {
    return;
  }

  aplicarRotaAtual();
}

/**
 * Inicializa os listeners globais da SPA e carrega a rota da URL atual.
 */
function iniciarApp() {
  if (inicializado) return;
  inicializado = true;

  document.addEventListener("click", aoClicarNoDocumento);
  window.addEventListener("popstate", aoMudarHistorico);

  aplicarRotaAtual();
}

iniciarApp();
