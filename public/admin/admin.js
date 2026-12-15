import { renderizarLogin } from './views/login.js';

const ROTA_LOGIN = '#/login';

function garantirRotaDeLogin() {
  if (window.location.hash !== ROTA_LOGIN) {
    history.replaceState(null, '', `${window.location.pathname}${window.location.search}${ROTA_LOGIN}`);
  }
}

function garantirEstilos() {
  const href = new URL('./admin.css', import.meta.url).href;
  const existente = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .find((link) => link.href === href);

  if (existente) return null;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.adminStyles = 'true';
  document.head.append(link);
  return link;
}

export function renderizar({ container } = {}) {
  const alvo = container || document.getElementById('root');
  if (!alvo) return undefined;

  document.title = 'Entrar | MBR Shield';
  garantirRotaDeLogin();
  const estiloCriado = garantirEstilos();
  const limparLogin = renderizarLogin(alvo);

  const aoMudarHash = () => garantirRotaDeLogin();
  window.addEventListener('hashchange', aoMudarHash);

  return () => {
    window.removeEventListener('hashchange', aoMudarHash);
    limparLogin?.();
    estiloCriado?.remove();
  };
}

// O mesmo módulo serve à SPA e ao acesso direto a /admin/.
if (document.body?.dataset.adminStandalone === 'true') {
  renderizar({ container: document.getElementById('root') });
}
