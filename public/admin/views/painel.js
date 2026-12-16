import { api } from '../../js/api.js';

/** Cria elementos do painel e insere dados da API como texto seguro. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Formata contagens inteiras conforme o idioma da Central Administrativa. */
function formatarQuantidade(quantidade) {
  return new Intl.NumberFormat('pt-BR').format(quantidade);
}

/** Informa ao roteador que a sessão expirou ou mostra uma falha recuperável. */
function tratarFalhaPainel(alerta, erro, aoNaoAutorizado) {
  if (erro?.status === 401) {
    aoNaoAutorizado?.();
    return;
  }

  alerta.textContent = 'Não foi possível carregar as análises. Tente novamente.';
  alerta.hidden = false;
}

/** Monta um cartão numérico com título, valor e destaque visual opcional. */
function criarCartaoResumo(rotulo, valor, classe = '') {
  const cartao = criarElemento('article', `analysis-summary-card${classe ? ` ${classe}` : ''}`);
  cartao.append(
    criarElemento('strong', 'analysis-summary-value', typeof valor === 'number' ? formatarQuantidade(valor) : valor),
    criarElemento('span', 'analysis-summary-label', rotulo),
  );
  return cartao;
}

/** Renderiza a distribuição de instalações ativas somente nas etapas retornadas pela API. */
function renderizarEtapas(container, etapas) {
  const cartao = criarElemento('section', 'analysis-card analysis-stages-card');
  cartao.setAttribute('aria-labelledby', 'analysis-stages-title');
  cartao.append(criarElemento('h2', 'analysis-card-title', 'Instalações por etapa'));
  cartao.querySelector('h2').id = 'analysis-stages-title';

  if (etapas.length === 0) {
    cartao.append(criarElemento('p', 'analysis-empty', 'Ainda não há instalações em andamento para este produto.'));
    container.append(cartao);
    return;
  }

  // A etapa com mais instalações abertas é o ponto de maior concentração atual.
  const maiorQuantidade = Math.max(...etapas.map((linha) => linha.quantidade));
  const lista = criarElemento('ol', 'analysis-stage-list');
  lista.setAttribute('aria-label', 'Instalações ativas agrupadas por etapa');

  etapas.forEach((linha) => {
    const etapaCritica = linha.quantidade === maiorQuantidade;
    const item = criarElemento('li', `analysis-stage${etapaCritica ? ' is-critical' : ''}`);
    const tituloEtapa = `Etapa ${linha.etapa}`;
    const progresso = document.createElement('progress');
    progresso.className = 'analysis-stage-track';
    progresso.max = Math.max(maiorQuantidade, 1);
    progresso.value = linha.quantidade;
    progresso.setAttribute('aria-label', `${formatarQuantidade(linha.quantidade)} instalações nesta etapa`);

    item.append(
      criarElemento('span', 'analysis-stage-number', String(linha.etapa)),
      criarElemento('span', 'analysis-stage-name', tituloEtapa),
      progresso,
      criarElemento('strong', 'analysis-stage-count', formatarQuantidade(linha.quantidade)),
    );
    if (etapaCritica) item.append(criarElemento('span', 'analysis-critical-badge', 'Maior concentração'));
    lista.append(item);
  });

  cartao.append(lista);
  container.append(cartao);
}

/** Renderiza as perguntas frequentes de FAQ que o endpoint atual disponibiliza. */
function renderizarDuvidas(container, duvidas) {
  const cartao = criarElemento('section', 'analysis-card analysis-questions-card');
  cartao.setAttribute('aria-labelledby', 'analysis-questions-title');
  const titulo = criarElemento('h2', 'analysis-card-title', 'Dúvidas no assistente');
  titulo.id = 'analysis-questions-title';
  cartao.append(titulo);

  if (duvidas.length === 0) {
    cartao.append(criarElemento('p', 'analysis-empty', 'Não há dúvidas frequentes retornadas para este produto.'));
  } else {
    const lista = criarElemento('ol', 'analysis-question-list');
    duvidas.forEach((duvida, indice) => {
      const item = criarElemento('li', 'analysis-question');
      item.append(
        criarElemento('span', 'analysis-question-rank', String(indice + 1)),
        criarElemento('span', 'analysis-question-text', duvida.pergunta),
        criarElemento('strong', 'analysis-question-count', `${formatarQuantidade(duvida.quantidade)}x`),
      );
      lista.append(item);
    });
    cartao.append(lista);
  }

  cartao.append(criarElemento(
    'p',
    'analysis-guidance',
    'Transforme dúvidas recorrentes em ajustes nas instruções ou nos checklists da aba Montagem.',
  ));
  container.append(cartao);
}

/** Atualiza cartões e gráficos para o produto selecionado, sem estimar dados ausentes. */
function atualizarAnalises(container, indicadores, produtoSlug) {
  const produto = indicadores.porProduto.find((linha) => linha.slug === produtoSlug);
  const etapas = indicadores.paradasPorEtapa
    .filter((linha) => linha.slug === produtoSlug)
    .sort((primeira, segunda) => primeira.etapa - segunda.etapa);
  const duvidas = indicadores.duvidasFrequentes
    .filter((linha) => linha.produtoSlug === produtoSlug)
    .sort((primeira, segunda) => segunda.quantidade - primeira.quantidade);
  const critico = etapas.reduce((maior, atual) => atual.quantidade > (maior?.quantidade ?? -1) ? atual : maior, null);

  const resumo = criarElemento('div', 'analysis-summary');
  resumo.append(
    criarCartaoResumo('Guias iniciados', produto?.iniciadas ?? 0),
    criarCartaoResumo('Montagens concluídas', produto?.concluidas ?? 0, 'is-complete'),
    criarCartaoResumo(
      critico ? `Mais instalações em andamento · ${formatarQuantidade(critico.quantidade)}` : 'Sem etapas ativas',
      critico ? `Etapa ${critico.etapa}` : '—',
      'is-critical',
    ),
  );

  const graficos = criarElemento('div', 'analysis-content-grid');
  const colunaPrincipal = criarElemento('div', 'analysis-main-column');
  colunaPrincipal.append(resumo);
  renderizarEtapas(colunaPrincipal, etapas);
  renderizarDuvidas(graficos, duvidas);
  graficos.prepend(colunaPrincipal);
  container.replaceChildren(graficos);
}

/** Busca os indicadores protegidos e monta o painel responsivo da área administrativa. */
export async function renderPainel(container, { aoNaoAutorizado } = {}) {
  const painel = criarElemento('section', 'admin-analytics');
  const cabecalho = criarElemento('header', 'analysis-page-heading');
  const titulo = criarElemento('h1', '', 'Análises e dúvidas');
  const seletorGrupo = criarElemento('div', 'analysis-product-field');
  const rotuloSeletor = criarElemento('label', '', 'Produto');
  const seletor = criarElemento('select', 'analysis-product-select');
  seletor.id = 'analysis-product';
  rotuloSeletor.htmlFor = seletor.id;
  seletor.disabled = true;
  seletorGrupo.append(rotuloSeletor, seletor);
  cabecalho.append(titulo, seletorGrupo);

  const alerta = criarElemento('div', 'admin-inline-alert');
  alerta.hidden = true;
  alerta.setAttribute('role', 'alert');
  const conteudo = criarElemento('div', 'analysis-dashboard');
  conteudo.setAttribute('aria-live', 'polite');
  conteudo.append(criarElemento('p', 'analysis-loading', 'Carregando indicadores…'));
  painel.append(cabecalho, alerta, conteudo);
  container.replaceChildren(painel);

  try {
    // O endpoint já agrega contagens por produto e preserva o vínculo das dúvidas ao produto.
    const indicadores = await api.get('/api/admin/indicadores');
    const produtos = Array.isArray(indicadores?.porProduto) ? indicadores.porProduto : [];

    if (produtos.length === 0) {
      seletor.hidden = true;
      rotuloSeletor.hidden = true;
      conteudo.replaceChildren(criarElemento('p', 'analysis-empty', 'Ainda não há produtos disponíveis para análise.'));
      return () => {};
    }

    produtos.forEach((produto) => {
      const opcao = criarElemento('option', '', produto.nome);
      opcao.value = produto.slug;
      seletor.append(opcao);
    });
    seletor.disabled = false;

    // O painel refaz somente a apresentação local ao trocar produto; não dispara novas consultas.
    const atualizar = () => atualizarAnalises(conteudo, indicadores, seletor.value);
    seletor.addEventListener('change', atualizar);
    atualizar();

    return () => seletor.removeEventListener('change', atualizar);
  } catch (erro) {
    conteudo.replaceChildren();
    tratarFalhaPainel(alerta, erro, aoNaoAutorizado);
    return () => {};
  }
}
