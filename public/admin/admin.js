import { iniciarRotasAdmin } from './rotas.js';

/** Carrega a folha de estilos do admin apenas se ela ainda não estiver ativa. */
function garantirEstilos() {
  // A URL absoluta permite comparar corretamente links relativos e evita duplicar o CSS.
  const href = new URL('./admin.css', import.meta.url).href;
  if (Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some((link) => link.href === href)) return null;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.adminStyles = 'true';
  document.head.append(link);
  return link;
}

/** Monta o ponto de entrada administrativo e devolve uma função para desmontá-lo. */
export function renderizar({ container } = {}) {
  // Aceita um container explícito (integração) ou usa #root no modo standalone.
  const alvo = container || document.getElementById('root');
  if (!alvo) return undefined;

  // O roteador registra eventos globais; guardamos sua limpeza junto à do CSS injetado.
  const estiloCriado = garantirEstilos();
  const pararRotas = iniciarRotasAdmin(alvo);
  return () => {
    pararRotas?.();
    estiloCriado?.remove();
  };
}

// A página HTML pode iniciar a aplicação diretamente sem depender de outro módulo chamador.
if (document.body?.dataset.adminStandalone === 'true') {
  renderizar({ container: document.getElementById('root') });
}
