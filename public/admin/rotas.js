import { api } from '../js/api.js';
import { renderizarLogin } from './views/login.js';
import { renderProdutos } from './views/produtos.js';
import { renderEditor } from './views/editor/editor.js';
import { renderPainel } from './views/painel.js';

const ROTA_LOGIN = '#/login';
const ROTA_PRODUTOS = '#/produtos';
const ROTA_ANALISES = '#/analises';

/** Cria um elemento e, quando fornecidos, aplica classe e conteúdo textual seguro. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Atualiza a rota do hash; opcionalmente substitui o histórico atual. */
function navegarPara(rota, substituirHistorico = false) {
  if (window.location.hash === rota) return;

  if (substituirHistorico) {
    // Troca rotas inválidas ou estado de sessão sem criar uma entrada extra no botão Voltar.
    const urlAtual = `${window.location.pathname}${window.location.search}${rota}`;
    history.replaceState(null, '', urlAtual);
    return;
  }

  window.location.hash = rota;
}

/** Constrói a navegação comum das páginas protegidas do painel. */
function criarCabecalhoAdmin(rotaAtual) {
  // Marca e link Guias retornam ao catálogo; o botão Sair é tratado pelo roteador.
  const cabecalho = criarElemento('header', 'admin-topbar');
  const marca = criarElemento('a', 'admin-brand');
  marca.href = ROTA_PRODUTOS;
  marca.setAttribute('aria-label', 'MBR Shield — catálogo de guias');

  const iconeEscudo = criarElemento('i', 'bi bi-shield-check admin-brand-icon');
  iconeEscudo.setAttribute('aria-hidden', 'true');

  const logotipo = criarElemento('img', 'admin-brand-logo');
  logotipo.src = '/img/LogoMBR.png';
  logotipo.alt = 'MBR';
  marca.append(iconeEscudo, logotipo);

  const navegacao = criarElemento('nav', 'admin-nav');
  navegacao.setAttribute('aria-label', 'Navegação administrativa');
  navegacao.id = 'admin-nav-mobile';

  // O botão só aparece no celular e deixa as opções recolhidas até a pessoa pedir para vê-las.
  const botaoMenu = criarElemento('button', 'admin-menu-toggle');
  botaoMenu.type = 'button';
  botaoMenu.setAttribute('aria-controls', navegacao.id);
  botaoMenu.setAttribute('aria-expanded', 'false');
  botaoMenu.setAttribute('aria-label', 'Abrir menu');
  botaoMenu.append(criarElemento('i', 'bi bi-list'));

  const linkGuias = criarElemento('a', `admin-nav-link${rotaAtual === ROTA_PRODUTOS || rotaAtual.startsWith('#produto/') ? ' active' : ''}`);
  linkGuias.href = ROTA_PRODUTOS;
  linkGuias.append(
    criarElemento('i', 'bi bi-journals'),
    document.createTextNode('Guias'),
  );
  linkGuias.addEventListener('click', fecharMenu);

  const botaoSair = criarElemento('button', 'admin-nav-link');
  botaoSair.type = 'button';
  botaoSair.dataset.adminLogout = 'true';
  botaoSair.append(
    criarElemento('i', 'bi bi-box-arrow-right'),
    document.createTextNode('Sair'),
  );
  botaoSair.addEventListener('click', fecharMenu);

  const linkAnalises = criarElemento('a', `admin-nav-link${rotaAtual === ROTA_ANALISES ? ' active' : ''}`, 'Análises e Dúvidas');
  linkAnalises.href = ROTA_ANALISES;
  linkAnalises.dataset.adminAnalises = 'true';
  linkAnalises.addEventListener('click', fecharMenu);

  navegacao.append(linkGuias, linkAnalises, botaoSair);
  cabecalho.append(marca, botaoMenu, navegacao);

  /** Sincroniza o estado visual do menu com os atributos acessíveis do botão. */
  function definirMenuAberto(aberto) {
    cabecalho.dataset.menuAberto = String(aberto);
    botaoMenu.setAttribute('aria-expanded', String(aberto));
    botaoMenu.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
    botaoMenu.replaceChildren(criarElemento('i', aberto ? 'bi bi-x-lg' : 'bi bi-list'));
  }

  /** Fecha o menu depois que uma opção que troca de tela é escolhida. */
  function fecharMenu() {
    definirMenuAberto(false);
  }

  botaoMenu.addEventListener('click', () => {
    definirMenuAberto(cabecalho.dataset.menuAberto !== 'true');
  });
  cabecalho.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && cabecalho.dataset.menuAberto === 'true') {
      fecharMenu();
      botaoMenu.focus();
    }
  });
  definirMenuAberto(false);
  return cabecalho;
}

/** Aceita somente rotas conhecidas e normaliza o alias antigo do catálogo. */
function extrairRotaAtual(hash) {
  if (hash === '#produtos') return ROTA_PRODUTOS;
  if (hash === ROTA_LOGIN || hash === ROTA_PRODUTOS || hash === ROTA_ANALISES) return hash;

  const rotaProduto = hash.match(/^#produto\/(\d+)$/);
  return rotaProduto ? `#produto/${rotaProduto[1]}` : null;
}

/** Instala a navegação hash, renderiza as telas e devolve a rotina de desmontagem. */
export function iniciarRotasAdmin(container) {
  container.classList.add('admin-root');

  let limparTelaAtual;
  let observadorFeedbackLogin;
  let numeroNavegacao = 0;
  let mensagemDeRota = '';

  /** Observa o feedback do formulário de login, que não pertence ao roteador. */
  function observarLogin() {
    observadorFeedbackLogin?.disconnect();

    const feedbackLogin = container.querySelector('.login-feedback');
    if (!feedbackLogin) return;

    // O formulário de login é mantido em outro módulo; observamos seu estado de sucesso para navegar.
    observadorFeedbackLogin = new MutationObserver(() => {
      const autenticado = feedbackLogin.classList.contains('is-success') && !feedbackLogin.hidden;
      if (autenticado) navegarPara(ROTA_PRODUTOS);
    });
    observadorFeedbackLogin.observe(feedbackLogin, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  /** Envia o logout à API e informa falhas sem remover a tela atual. */
  async function encerrarSessao() {
    const botaoSair = container.querySelector('[data-admin-logout]');
    if (!botaoSair || botaoSair.disabled) return;

    botaoSair.disabled = true;
    try {
      await api.post('/api/admin/logout');
      mensagemDeRota = '';
      navegarPara(ROTA_LOGIN);
    } catch (erro) {
      if (erro?.status === 401) {
        navegarPara(ROTA_LOGIN);
        return;
      }

      botaoSair.disabled = false;
      const alerta = container.querySelector('.admin-route-alert');
      if (alerta) {
        alerta.textContent = 'Não foi possível encerrar a sessão. Tente novamente.';
        alerta.hidden = false;
      }
    }
  }

  /** Escolhe a tela pela rota e descarta resultados assíncronos que ficaram obsoletos. */
  async function renderizarRotaAtual() {
    const hash = window.location.hash || ROTA_LOGIN;
    if (!window.location.hash) navegarPara(ROTA_LOGIN, true);

    const rotaAtual = extrairRotaAtual(hash);
    if (!rotaAtual) {
      navegarPara(ROTA_LOGIN, true);
      return renderizarRotaAtual();
    }

    // Cada render recebe um número. Se um fetch antigo terminar depois da navegação,
    // sua tela será descartada em vez de substituir o conteúdo mais recente.
    const numeroDestaNavegacao = ++numeroNavegacao;
    observadorFeedbackLogin?.disconnect();
    limparTelaAtual?.();
    limparTelaAtual = undefined;

    // A tela de login não usa o cabeçalho das rotas autenticadas.
    if (rotaAtual === ROTA_LOGIN) {
      document.title = 'Entrar | MBR Shield';
      limparTelaAtual = renderizarLogin(container);
      observarLogin();
      return;
    }

    // As rotas protegidas compartilham cabeçalho e diferem apenas entre lista e editor.
    const estaNaLista = rotaAtual === ROTA_PRODUTOS;
    const estaEmAnalises = rotaAtual === ROTA_ANALISES;
    const idProduto = estaNaLista || estaEmAnalises ? null : Number(rotaAtual.slice('#produto/'.length));
    document.title = estaNaLista
      ? 'Catálogo de guias | MBR Shield'
      : estaEmAnalises ? 'Análises e dúvidas | MBR Shield' : 'Editar guia | MBR Shield';

    const cabecalho = criarCabecalhoAdmin(rotaAtual);
    cabecalho.querySelector('[data-admin-logout]').addEventListener('click', () => {
      void encerrarSessao();
    });

    const areaConteudo = criarElemento('main', 'admin-route-content');
    const alertaRota = criarElemento('p', 'admin-route-alert', mensagemDeRota);
    alertaRota.hidden = !mensagemDeRota;
    areaConteudo.append(alertaRota);
    container.replaceChildren(cabecalho, areaConteudo);

    // Renderiza fora da tela ativa enquanto carrega, para não exibir uma rota que já foi abandonada.
    const tela = document.createElement('div');
    const voltarAoCatalogo = () => navegarPara(ROTA_PRODUTOS);
    const aoSessaoExpirar = () => window.dispatchEvent(new CustomEvent('admin:unauthorized'));
    const funcaoDeLimpeza = estaNaLista
      ? await renderProdutos(tela)
      : estaEmAnalises
        ? await renderPainel(tela, { aoNaoAutorizado: aoSessaoExpirar })
        : await renderEditor(tela, idProduto, voltarAoCatalogo, { aoNaoAutorizado: aoSessaoExpirar });

    if (numeroDestaNavegacao !== numeroNavegacao) {
      funcaoDeLimpeza?.();
      return;
    }

    limparTelaAtual = funcaoDeLimpeza;
    areaConteudo.append(tela);
  }

  // Esses handlers conectam mudanças do endereço e expiração de sessão ao fluxo de renderização.
  const aoAlterarHash = () => { void renderizarRotaAtual(); };
  const aoSessaoExpirar = () => {
    mensagemDeRota = 'Sua sessão expirou. Entre novamente.';
    navegarPara(ROTA_LOGIN, true);
    void renderizarRotaAtual();
  };

  window.addEventListener('hashchange', aoAlterarHash);
  window.addEventListener('admin:unauthorized', aoSessaoExpirar);
  void renderizarRotaAtual();

  // A função retornada permite que quem inicializou o roteador remova listeners e observadores.
  return () => {
    window.removeEventListener('hashchange', aoAlterarHash);
    window.removeEventListener('admin:unauthorized', aoSessaoExpirar);
    observadorFeedbackLogin?.disconnect();
    limparTelaAtual?.();
  };
}
