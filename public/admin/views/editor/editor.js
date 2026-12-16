import { api } from '../../../js/api.js';
import { renderDados } from './dados.js';
import { renderEtapas } from './etapas.js';
import { renderFaq } from './faq.js';
import { carregarPreviaGuia, renderPublicar } from './publicar.js';

const SECOES_EDITOR = [
  { id: 'dados', rotulo: 'Dados técnicos', icone: 'bi-card-list' },
  { id: 'etapas', rotulo: 'Montagem', icone: 'bi-tools' },
  { id: 'faq', rotulo: 'FAQ', icone: 'bi-question-circle' },
  { id: 'publicar', rotulo: 'Revisão e publicação', icone: 'bi-check2-circle' },
  { id: 'qrcode', rotulo: 'QR Code', icone: 'bi-qr-code' },
];

/** Cria elementos do editor usando texto seguro para os dados recebidos da API. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Converte erros da API em mensagens adequadas para a tela do editor. */
function obterMensagemErro(erro) {
  if (erro?.status === 401) return 'Sua sessão expirou. Entre novamente.';
  return erro?.message || 'Não foi possível abrir o produto.';
}

/** Monta título, ação de retorno e status atual do guia. */
function criarCabecalhoEditor(produto) {
  const cabecalho = criarElemento('header', 'admin-editor-heading');

  const grupoTitulo = criarElemento('div', 'editor-title-group');
  grupoTitulo.append(
    criarElemento('h1', '', produto.nome),
    criarElemento('p', '', 'Edição do guia'),
  );

  // O rótulo e a cor do status derivam do estado recebido, sem inferência local adicional.
  const indicadorStatus = criarElemento('span', 'admin-status editor-status is-saved', '✓ Salvo');
  const acoes = criarElemento('div', 'editor-heading-actions');
  const botaoPrevia = criarElemento('button', 'admin-button secondary editor-preview-button', 'Pré-visualizar');
  botaoPrevia.type = 'button';
  const retornoPrevia = criarElemento('p', 'editor-preview-feedback');
  retornoPrevia.hidden = true;
  botaoPrevia.addEventListener('click', async () => {
    botaoPrevia.disabled = true;
    retornoPrevia.hidden = true;
    try {
      await carregarPreviaGuia(produto);
    } catch (erro) {
      if (erro?.status === 401) {
        window.dispatchEvent(new CustomEvent('admin:unauthorized'));
      } else {
        retornoPrevia.textContent = 'Não foi possível abrir a prévia. Tente novamente.';
        retornoPrevia.hidden = false;
      }
    } finally {
      botaoPrevia.disabled = false;
    }
  });
  acoes.append(indicadorStatus, botaoPrevia, retornoPrevia);

  cabecalho.append(grupoTitulo, acoes);
  return { cabecalho, indicadorStatus };
}

/** Desenha as abas e marca visualmente/semanticamente a seção ativa. */
function criarNavegacaoAbas(navegacao, secaoAtiva, selecionarSecao) {
  navegacao.replaceChildren();
  navegacao.setAttribute('aria-label', 'Seções do editor');

  SECOES_EDITOR.forEach(({ id, rotulo, icone }) => {
    const classeAtiva = id === secaoAtiva ? 'active' : '';
    const botaoAba = criarElemento('button', `admin-tab ${classeAtiva}`);
    botaoAba.type = 'button';
    botaoAba.setAttribute('aria-selected', String(id === secaoAtiva));
    botaoAba.append(
      criarElemento('i', `bi ${icone}`),
      document.createTextNode(rotulo),
    );
    botaoAba.addEventListener('click', () => { void selecionarSecao(id); });
    navegacao.append(botaoAba);
  });
}

/** Mostra a limitação de rascunhos ou carrega o QR e oferece seu download. */
function renderQrCode(container, produto) {
  const paginaQr = criarElemento('section', 'qrcode-page');
  paginaQr.append(
    criarElemento('div', 'section-heading', 'QR Code'),
    criarElemento('p', 'qrcode-description', 'Use o código para abrir o guia de montagem deste produto.'),
  );

  if (produto.statusGuia !== 'PUBLICADO') {
    // O endpoint do QR só fica disponível para guias publicados, então explicamos a condição aqui.
    const avisoIndisponivel = criarElemento('div', 'qrcode-unavailable');
    avisoIndisponivel.setAttribute('role', 'status');
    avisoIndisponivel.append(
      criarElemento('i', 'bi bi-info-circle-fill'),
      criarElemento('div', '', 'Este guia ainda está em rascunho. O QR Code fica disponível depois que a publicação for concluída.'),
    );
    paginaQr.append(avisoIndisponivel);
    container.replaceChildren(paginaQr);
    return;
  }

  // O endpoint retorna a imagem exibida aqui; o link de download usa a mesma rota com baixar=1.
  const gradeQr = criarElemento('div', 'qrcode-grid');
  const cartaoImagem = criarElemento('div', 'qrcode-image-card');
  const imagemQr = criarElemento('img', 'qrcode-image');
  imagemQr.src = `/api/admin/produtos/${encodeURIComponent(produto.id)}/qrcode`;
  imagemQr.alt = `QR Code do guia ${produto.nome}`;
  imagemQr.addEventListener('error', () => {
    imagemQr.hidden = true;
    cartaoImagem.append(criarElemento('p', 'admin-inline-alert', 'Não foi possível carregar o QR Code. Tente novamente.'));
  });
  cartaoImagem.append(imagemQr, criarElemento('p', 'qrcode-caption', 'QR Code do guia'));

  const cartaoAcoes = criarElemento('div', 'qrcode-actions-card');
  cartaoAcoes.append(
    criarElemento('h3', '', 'QR Code do produto'),
    criarElemento('p', '', 'Baixe a imagem para usar na etiqueta ou embalagem.'),
  );
  const linkDownload = criarElemento('a', 'admin-button qrcode-download');
  linkDownload.href = `/api/admin/produtos/${encodeURIComponent(produto.id)}/qrcode?baixar=1`;
  linkDownload.setAttribute('download', '');
  linkDownload.append(
    criarElemento('i', 'bi bi-download'),
    document.createTextNode('Baixar imagem PNG'),
  );
  cartaoAcoes.append(
    linkDownload,
    criarElemento('p', 'admin-muted', `Produto: ${produto.nome} · Código: ${produto.slug}`),
  );

  gradeQr.append(cartaoImagem, cartaoAcoes);
  paginaQr.append(gradeQr);
  container.replaceChildren(paginaQr);
}

/** Encaminha cada aba ao módulo que conhece seu conteúdo e suas operações. */
function renderizarSecao(nomeSecao, contexto) {
  const { container, produto, detalhe, atualizarDetalhe, indicadorStatus, aoNaoAutorizado } = contexto;

  // Dados e QR usam o detalhe atual; etapas e FAQ carregam e salvam suas coleções próprias.
  if (nomeSecao === 'dados') renderDados(container, detalhe.produto);
  if (nomeSecao === 'etapas') {
    return renderEtapas(container, produto, (novoDetalhe) => {
      atualizarDetalhe(novoDetalhe);
      indicadorStatus.textContent = '✓ Salvo';
    }, { aoNaoAutorizado });
  }
  if (nomeSecao === 'faq') {
    return renderFaq(container, produto, atualizarDetalhe, { aoNaoAutorizado });
  }
  if (nomeSecao === 'qrcode') renderQrCode(container, detalhe.produto);
  if (nomeSecao === 'publicar') {
    return renderPublicar(container, detalhe.produto, (produtoAtualizado) => {
      // Atualiza somente o status, preservando etapas e FAQ que já estão no detalhe compartilhado.
      atualizarDetalhe({ ...detalhe, produto: { ...detalhe.produto, ...produtoAtualizado } });
      const publicado = produtoAtualizado.statusGuia === 'PUBLICADO';
      indicadorStatus.textContent = '✓ Salvo';
      indicadorStatus.classList.add('is-saved');
    }, {
      aoNaoAutorizado,
      aoIrParaEtapa: async (ordem) => {
        await selecionarSecao('etapas');
        container.querySelector(`[data-etapa-ordem="${ordem}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
      aoIrParaDados: () => { void selecionarSecao('dados'); },
    });
  }
  return undefined;
}

/** Carrega o produto e inicializa o conjunto de abas do editor. */
export async function renderEditor(container, produtoOuId, aoVoltar = () => {}, { aoNaoAutorizado } = {}) {
  const idProduto = typeof produtoOuId === 'object' ? produtoOuId.id : produtoOuId;
  container.replaceChildren(criarElemento('p', 'admin-muted', 'Carregando produto…'));

  try {
    // Este detalhe fornece nome/status e é atualizado após os PUTs para sincronizar as abas.
    let detalhe = await api.get(`/api/admin/produtos/${idProduto}`);
    const editor = criarElemento('section', 'admin-editor');
    const { cabecalho, indicadorStatus } = criarCabecalhoEditor(detalhe.produto);
    const navegacaoAbas = criarElemento('nav', 'admin-tabs');
    const conteudoAba = criarElemento('section', 'admin-tab-content');
    editor.append(cabecalho, navegacaoAbas, conteudoAba);
    container.replaceChildren(editor);

    let sequenciaDeSelecao = 0;
    /** Atualiza a aba ativa e passa a ela o estado compartilhado do produto. */
    async function selecionarSecao(nomeSecao) {
      // A sequência invalida renderizações iniciadas por cliques anteriores em outras abas.
      const selecaoAtual = ++sequenciaDeSelecao;
      criarNavegacaoAbas(navegacaoAbas, nomeSecao, selecionarSecao);

      // O callback propaga a resposta de PUT para que as próximas abas usem o estado salvo.
      const contexto = {
        container: conteudoAba,
        produto: detalhe.produto,
        detalhe,
        atualizarDetalhe: (novoDetalhe) => { detalhe = novoDetalhe; },
        indicadorStatus,
        aoNaoAutorizado,
        selecionarSecao,
      };
      await renderizarSecao(nomeSecao, contexto);

      // Cada aba pode carregar dados em paralelo; somente a aba escolhida por último mantém a tela.
      if (selecaoAtual !== sequenciaDeSelecao) return;
    }

    await selecionarSecao('dados');
    return () => { sequenciaDeSelecao += 1; };
  } catch (erro) {
    // Uma sessão expirada é comunicada ao roteador; outros erros permanecem nesta tela.
    if (erro?.status === 401) {
      if (aoNaoAutorizado) aoNaoAutorizado();
      else window.dispatchEvent(new CustomEvent('admin:unauthorized'));
    }

    const avisoErro = criarElemento('p', 'admin-feedback is-error', obterMensagemErro(erro));
    const botaoVoltar = criarElemento('button', 'admin-button secondary', 'Voltar para o catálogo');
    botaoVoltar.type = 'button';
    botaoVoltar.addEventListener('click', aoVoltar);
    container.replaceChildren(avisoErro, botaoVoltar);
  }

  return () => {};
}
