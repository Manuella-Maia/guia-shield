import { api } from '../../js/api.js';

/** Cria elementos do catálogo e insere conteúdo da API apenas como texto. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Converte o status interno da API em um rótulo legível no catálogo. */
function obterRotuloStatus(statusGuia) {
  return statusGuia === 'PUBLICADO' ? 'Publicado' : 'Rascunho';
}

/** Constrói uma linha da tabela e liga a ação de edição ao hash do produto. */
function criarLinhaProduto(produto) {
  const linha = document.createElement('tr');

  // A primeira célula reúne nome e identificadores secundários do produto.
  const celulaProduto = criarElemento('td', 'catalog-product');
  celulaProduto.dataset.label = 'Produto';
  celulaProduto.append(
    criarElemento('strong', '', produto.nome),
    criarElemento('span', '', `${produto.categoria} · ${produto.slug}`),
  );

  const celulaSistema = criarElemento('td', 'catalog-secondary', produto.sistema || '—');
  celulaSistema.dataset.label = 'Sistema';

  // O operador explícito preserva carga igual a zero, tratando apenas ausência como traço.
  const valorCarga = produto.carga === null || produto.carga === undefined
    ? '—'
    : String(produto.carga);
  const celulaCarga = criarElemento('td', 'catalog-secondary', valorCarga);
  celulaCarga.dataset.label = 'Carga';

  const celulaStatus = criarElemento('td');
  celulaStatus.dataset.label = 'Status';
  // A classe aplica o destaque visual apenas aos guias que já foram publicados.
  const classeStatus = produto.statusGuia === 'PUBLICADO' ? 'published' : '';
  celulaStatus.append(
    criarElemento('span', `admin-status ${classeStatus}`, obterRotuloStatus(produto.statusGuia)),
  );

  const celulaAcoes = criarElemento('td', 'catalog-actions');
  celulaAcoes.dataset.label = 'Ações';
  const linkEditar = criarElemento('a', 'admin-button outline', 'Editar conteúdo');
  linkEditar.href = `#produto/${encodeURIComponent(produto.id)}`;
  linkEditar.setAttribute('aria-label', `Editar conteúdo de ${produto.nome}`);
  celulaAcoes.append(linkEditar);

  linha.append(celulaProduto, celulaSistema, celulaCarga, celulaStatus, celulaAcoes);
  return linha;
}

/** Atualiza a contagem de guias publicados e rascunhos, incluindo a forma singular. */
function atualizarResumo(resumo, produtos) {
  // O resumo é calculado a partir da lista recebida para não manter contadores divergentes.
  const totalPublicados = produtos.filter((produto) => produto.statusGuia === 'PUBLICADO').length;
  const totalRascunhos = produtos.length - totalPublicados;
  const textoPublicados = totalPublicados === 1 ? 'guia publicado' : 'guias publicados';
  const textoRascunhos = totalRascunhos === 1 ? 'rascunho' : 'rascunhos';
  resumo.textContent = `${totalPublicados} ${textoPublicados} · ${totalRascunhos} ${textoRascunhos}`;
}

/** Mostra erro de catálogo ou delega uma sessão expirada ao roteador administrativo. */
function mostrarErroCatalogo(alerta, erro) {
  if (erro?.status === 401) {
    window.dispatchEvent(new CustomEvent('admin:unauthorized'));
    return;
  }

  alerta.textContent = 'Não foi possível carregar o catálogo. Tente novamente.';
  alerta.hidden = false;
}

/** Monta o catálogo, busca produtos e alterna entre tabela e estado vazio. */
export async function renderProdutos(container) {
  // A estrutura inicial aparece imediatamente, permitindo mostrar o estado de carregamento.
  const catalogo = criarElemento('section', 'admin-catalog');
  const cabecalhoPagina = criarElemento('header', 'admin-page-heading');
  const identificacao = criarElemento('p', 'admin-eyebrow', 'Central administrativa');
  const titulo = criarElemento('h1', '', 'Catálogo de guias');
  const resumo = criarElemento('p', 'admin-page-summary', 'Carregando guias…');
  cabecalhoPagina.append(identificacao, titulo, resumo);

  // A mensagem fica oculta até uma falha ocorrer e usa role=alert para leitores de tela.
  const alerta = criarElemento('div', 'admin-inline-alert');
  alerta.hidden = true;
  alerta.setAttribute('role', 'alert');

  const tabelaContainer = criarElemento('div', 'admin-catalog-table-wrap');
  const tabela = criarElemento('table', 'admin-catalog-table');
  // Cabeçalho e corpo são separados semanticamente; cada linha será criada após o GET.
  const cabecalhoTabela = document.createElement('thead');
  const linhaCabecalho = document.createElement('tr');
  ['Produto', 'Sistema', 'Carga', 'Status', 'Ações'].forEach((rotulo) => {
    linhaCabecalho.append(criarElemento('th', '', rotulo));
  });
  cabecalhoTabela.append(linhaCabecalho);

  const corpoTabela = document.createElement('tbody');
  tabela.append(cabecalhoTabela, corpoTabela);
  tabelaContainer.append(tabela);

  // A tabela e o estado vazio ocupam o mesmo espaço, mas nunca ficam visíveis ao mesmo tempo.
  const estadoVazio = criarElemento('div', 'admin-empty-state');
  estadoVazio.hidden = true;
  estadoVazio.append(
    criarElemento('strong', '', 'Nenhum guia encontrado'),
    criarElemento('span', '', 'Os produtos cadastrados aparecerão aqui.'),
  );

  catalogo.append(cabecalhoPagina, alerta, tabelaContainer, estadoVazio);
  container.replaceChildren(catalogo);

  try {
    // O catálogo inteiro vem de uma única consulta; linhas e estado vazio são derivados dela.
    const produtos = await api.get('/api/admin/produtos');
    // Depois da resposta, atualiza resumo, linhas e visibilidade de acordo com a quantidade.
    atualizarResumo(resumo, produtos);
    corpoTabela.replaceChildren(...produtos.map(criarLinhaProduto));
    tabelaContainer.hidden = produtos.length === 0;
    estadoVazio.hidden = produtos.length !== 0;
  } catch (erro) {
    resumo.textContent = 'Os guias não puderam ser carregados.';
    mostrarErroCatalogo(alerta, erro);
  }

  return () => {};
}
