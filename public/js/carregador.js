// Carregador de páginas da SPA: busca o HTML da rota, injeta apenas o <main> e executa renderizar().

const TITULO_PADRAO = 'Ecocaixas';

// Guarda a função de limpeza retornada pela tela atual (para remover timers/listeners ao sair dela)
let limpezaAtual = null;
// Contador incremental que identifica cada navegação e evita que respostas antigas sobrescrevam a tela atual
let sequenciaNavegacao = 0;
// Instância de AbortController da navegação em andamento; permite cancelar o fetch() anterior se o usuário trocar de rota rápido
let controladorAtual = null;

/**
 * Localiza o elemento <main> da casca da SPA onde o conteúdo das rotas é injetado.
 */
function obterContainerPrincipal() {
  return document.getElementById('root') || document.querySelector('main');
}

/**
 * Executa e limpa a função de desmontagem retornada pela tela anterior, se existir,
 * evitando acúmulo de listeners ou timers entre navegações.
 */
function executarLimpezaAtual() {
  if (typeof limpezaAtual !== 'function') return;

  try {
    limpezaAtual();
  } finally {
    // O bloco finally garante que a referência seja zerada mesmo se a limpeza lançar erro
    limpezaAtual = null;
  }
}

/**
 * Monta uma tela simples de aviso (ex.: erro de carregamento ou fallback 404)
 * usando apenas APIs seguras do DOM (sem innerHTML, conforme regra de CSP).
 */
function renderizarMensagem(container, tituloTexto, descricaoTexto, textoLink = 'Voltar para o início') {
  const secao = document.createElement('section');
  secao.className = 'py-4';

  const titulo = document.createElement('h1');
  titulo.className = 'h3 mb-3';
  titulo.textContent = tituloTexto;

  const descricao = document.createElement('p');
  descricao.className = 'text-muted mb-3';
  descricao.textContent = descricaoTexto;

  const link = document.createElement('a');
  link.className = 'btn btn-outline-primary';
  link.href = '/';
  link.textContent = textoLink;

  // append() insere múltiplos elementos filhos de uma vez dentro de <section>
  secao.append(titulo, descricao, link);

  container.className = 'container py-5';
  // replaceChildren() limpa tudo o que estava em #root e insere a nova seção em uma única operação
  container.replaceChildren(secao);
}

/**
 * Busca o arquivo HTML da rota (resolvido a partir da localização deste módulo),
 * faz o parse do documento e retorna apenas o elemento <main> sem scripts embutidos.
 */
async function buscarMainDaRota(caminhoHtml, sinal) {
  // import.meta.url é a URL real deste arquivo (/js/carregador.js).
  // new URL(caminho, base) resolve caminhos "../" a partir do arquivo JS, e não da barra de endereços (ex.: /guia/slug).
  const urlHtml = new URL(caminhoHtml, import.meta.url).href;

  // A opção { signal } conecta o fetch() ao AbortController; se abort() for chamado, a requisição é cancelada na hora
  const resposta = await fetch(urlHtml, { signal: sinal });

  if (!resposta.ok) {
    throw new Error('Falha ao carregar o conteúdo da página.');
  }

  const htmlTexto = await resposta.text();

  // DOMParser transforma a string HTML em um documento virtual em memória (sem renderizar na tela nem executar scripts)
  const doc = new DOMParser().parseFromString(htmlTexto, 'text/html');

  const mainOrigem = doc.querySelector('main');

  if (!mainOrigem) {
    throw new Error('Elemento <main> não encontrado no HTML da rota.');
  }

  // Garante que nenhum script embutido seja transferido para o DOM ativo
  mainOrigem.querySelectorAll('script').forEach((script) => script.remove());

  return mainOrigem;
}

/**
 * Importa dinamicamente o módulo ES da rota, aceitando tanto uma função () => import(...)
 * quanto uma string de caminho resolvida em relação a este arquivo.
 */
async function importarModuloDaRota(modulo) {
  if (!modulo) return null;

  if (typeof modulo === 'function') {
    return modulo();
  }

  // Resolve o caminho relativo do módulo JS a partir de /js/carregador.js usando import.meta.url
  const urlModulo = new URL(modulo, import.meta.url).href;

  // import() dinâmico carrega o arquivo .js sob demanda e retorna uma Promise com suas exportações
  return import(urlModulo);
}

/**
 * Orquestra a troca de página na SPA:
 * 1. Cancela requisições pendentes e executa a limpeza da tela anterior.
 * 2. Busca o HTML da nova rota (se houver) e substitui o conteúdo de #root.
 * 3. Atualiza o título da aba e chama renderizar(contexto) no módulo da rota.
 */
export async function carregarPagina({ rota, params = {}, caminho = window.location.pathname }) {
  const container = obterContainerPrincipal();
  if (!container || !rota) return;

  // Token incremental: se outra navegação começar enquanto esta espera o fetch/import, o token fica defasado e ela é ignorada
  sequenciaNavegacao += 1;
  const token = sequenciaNavegacao;

  // AbortController é uma interface nativa do navegador para cancelar operações assíncronas (como fetch).
  // Se já havia uma requisição da rota anterior em curso, .abort() cancela essa requisição antes de iniciar a nova.
  if (controladorAtual) {
    controladorAtual.abort();
  }

  controladorAtual = new AbortController();

  // signal é o objeto passado ao fetch() que recebe o aviso quando controladorAtual.abort() é chamado
  const { signal } = controladorAtual;

  executarLimpezaAtual();

  try {
    let mainOrigem = null;

    if (rota.html) {
      mainOrigem = await buscarMainDaRota(rota.html, signal);
      if (token !== sequenciaNavegacao) return;
    }

    document.title = rota.titulo || TITULO_PADRAO;

    if (mainOrigem) {
      // Sincroniza as classes de layout (ex.: container py-4 / py-5) do <main> da rota no #root
      container.className = mainOrigem.className;

      // document.importNode(no, true) clona profundamente cada nó do documento virtual (DOMParser) para o document ativo da página
      const nos = Array.from(mainOrigem.childNodes, (no) => document.importNode(no, true));

      container.replaceChildren(...nos);
    } else {
      container.className = 'container py-5';
      container.replaceChildren();
    }

    const moduloCarregado = await importarModuloDaRota(rota.modulo);
    if (token !== sequenciaNavegacao) return;

    // Optional chaining (?.) evita erro caso moduloCarregado seja null; verifica se o módulo exporta renderizar()
    if (typeof moduloCarregado?.renderizar === 'function') {
      const possivelLimpeza = await moduloCarregado.renderizar({
        container,
        params,
        caminho,
        rota,
      });

      if (token === sequenciaNavegacao && typeof possivelLimpeza === 'function') {
        limpezaAtual = possivelLimpeza;
      }
      return;
    }

    // Fallback caso page404.js ainda não exporte renderizar()
    if (rota.caminho === '*') {
      renderizarMensagem(
        container,
        'Página não encontrada',
        'O endereço acessado não existe nesta aplicação.',
      );
    }
  } catch (erro) {
    // Quando AbortController.abort() cancela o fetch(), o navegador rejeita a Promise com erro.name === 'AbortError'.
    // Ignoramos esse caso porque o cancelamento foi intencional (o usuário já foi para outra rota).
    if (erro?.name === 'AbortError' || token !== sequenciaNavegacao) {
      return;
    }

    document.title = TITULO_PADRAO;
    renderizarMensagem(
      container,
      'Não foi possível carregar a página',
      'Ocorreu um erro ao carregar este conteúdo. Tente novamente em instantes.',
    );
  }
}
