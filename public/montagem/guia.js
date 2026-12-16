import { api } from '../js/api.js';
import {
  criarMensagem,
  renderizarTelaConclusao,
  renderizarTelaEtapa,
  renderizarTelaInicial,
} from './telas.js';

const PREFIXO_CHAVE_INSTALACAO = 'instalacao:';
const MENSAGEM_GUIA_INDISPONIVEL = 'guia não encontrado ou indisponível';
let sequenciaRenderizacao = 0;
let slugRenderizado = null;

/**
 * Registra a folha visual específica do guia no documento principal da SPA.
 * O CSS permanece no documento, mas seus seletores são limitados à classe .guia-app.
 *
 * @returns {void}
 */
function carregarEstilosDoGuia() {
  const estiloExistente = document.head.querySelector('[data-estilo-guia-montagem]');
  if (estiloExistente) return;

  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet';
  estilo.href = '/montagem/guia.css';
  estilo.dataset.estiloGuiaMontagem = 'true';
  document.head.append(estilo);
}

/**
 * Monta a chave isolada de armazenamento para o slug atual.
 *
 * @param {string} slug - Slug público do guia.
 * @returns {string} Chave local exclusiva do guia.
 */
function criarChaveInstalacao(slug) {
  return `${PREFIXO_CHAVE_INSTALACAO}${slug}`;
}

/**
 * Lê apenas o identificador da instalação, tratando armazenamento bloqueado.
 *
 * @param {string} chave - Chave de armazenamento do guia.
 * @returns {string|null} Identificador salvo ou null quando indisponível/ausente.
 */
function lerIdentificadorInstalacao(chave) {
  try {
    return window.localStorage.getItem(chave);
  } catch (erro) {
    console.warn('O navegador não permitiu consultar a instalação salva.', erro);
    return null;
  }
}

/**
 * Grava somente o identificador retornado pelo servidor.
 *
 * @param {string} chave - Chave local do guia.
 * @param {string} identificador - ID da instalação criada pelo servidor.
 * @returns {boolean} Indica se o identificador foi armazenado.
 */
function salvarIdentificadorInstalacao(chave, identificador) {
  try {
    window.localStorage.setItem(chave, identificador);
    return true;
  } catch (erro) {
    console.warn('A instalação foi iniciada, mas não pôde ser salva para retomada.', erro);
    return false;
  }
}

/**
 * Remove um identificador que o servidor não reconhece mais.
 *
 * @param {string} chave - Chave local do guia.
 * @returns {void}
 */
function removerIdentificadorInstalacao(chave) {
  try {
    window.localStorage.removeItem(chave);
  } catch (erro) {
    console.warn('O navegador não permitiu remover o identificador local.', erro);
  }
}

/**
 * Constrói o texto seguro para falhas esperadas e inesperadas da API.
 *
 * @param {Error & {status?: number}} erro - Erro exposto por api.js.
 * @param {string} alternativa - Mensagem caso o erro não tenha texto útil.
 * @returns {string} Mensagem pronta para apresentação como texto.
 */
function obterMensagemErro(erro, alternativa) {
  return typeof erro?.message === 'string' && erro.message.trim()
    ? erro.message
    : alternativa;
}

/**
 * Desenha uma mensagem de estado dentro da raiz da rota.
 *
 * @param {HTMLElement} container - Container principal da SPA.
 * @param {string} mensagem - Texto simples a apresentar.
 * @param {'erro'|'informacao'} [tipo='erro'] - Tipo visual da mensagem.
 * @returns {void}
 */
function renderizarEstado(container, mensagem, tipo = 'erro') {
  const tela = document.createElement('section');
  tela.className = 'guia-app guia-estado';
  tela.append(criarMensagem(mensagem, tipo));
  container.replaceChildren(tela);
}

/**
 * Confirma que a execução assíncrona ainda pertence à visita atual do guia.
 *
 * @param {number} sequenciaAtual - Sequência capturada pela renderização.
 * @returns {boolean} True quando a resposta ainda pode atualizar a tela.
 */
function renderizacaoContinuaAtiva(sequenciaAtual) {
  if (sequenciaAtual !== sequenciaRenderizacao) return false;

  const caminhoAtual = window.location.pathname.replace(/\/+$/, '');
  const segmentosRota = caminhoAtual.split('/').filter(Boolean);
  if (segmentosRota.length !== 2 || segmentosRota[0] !== 'guia') return false;

  try {
    return decodeURIComponent(segmentosRota[1]) === slugRenderizado;
  } catch {
    return false;
  }
}

/**
 * Decide qual tela mostrar conforme o estado confirmado pelo servidor.
 *
 * @param {Object} opcoes - Estado completo e callbacks do fluxo.
 * @param {HTMLElement} opcoes.container - Raiz da rota.
 * @param {Object} opcoes.guia - Dados do guia público.
 * @param {Object|null} opcoes.instalacao - Estado devolvido pela API, se iniciado.
 * @param {Function} opcoes.aoIniciar - Ação de criação da instalação.
 * @param {Function} opcoes.aoContinuar - Ação para abrir o progresso recuperado pelo servidor.
 * @param {Function} opcoes.aoConfirmar - Ação de confirmação da etapa.
 * @param {Function} opcoes.aoConcluir - Ação de conclusão da instalação.
 * @param {Function} opcoes.aoRecomecar - Ação para iniciar uma nova instalação.
 * @param {string} [opcoes.mensagemEtapa] - Erro mais recente da confirmação.
 * @param {string} [opcoes.mensagemConclusao] - Erro mais recente da conclusão.
 * @param {string} [opcoes.mensagemInformativa] - Aviso não bloqueante para a tela.
 * @param {number[]} [opcoes.ordensMarcadas] - Seleções em memória após recusa da API.
 * @param {number[]} [opcoes.itensVerificacaoMarcados] - Verificações finais marcadas nesta visita.
 * @param {boolean} [opcoes.mostrarTelaInicial] - Mantém a abertura visível para oferecer retomada.
 * @returns {void}
 */
function renderizarEstadoDaInstalacao({
  container,
  guia,
  instalacao,
  aoIniciar,
  aoContinuar,
  aoConfirmar,
  aoConcluir,
  aoRecomecar,
  mensagemEtapa = '',
  mensagemConclusao = '',
  mensagemInformativa = '',
  ordensMarcadas = [],
  itensVerificacaoMarcados = [],
  mostrarTelaInicial = false,
}) {
  const etapas = Array.isArray(guia.etapas) ? guia.etapas : [];

  if (!instalacao || mostrarTelaInicial) {
    renderizarTelaInicial({
      container,
      guia,
      aoIniciar: instalacao ? null : aoIniciar,
      aoContinuar: instalacao ? aoContinuar : null,
      etapaAtualSalva: instalacao?.etapaAtual,
      mensagemErro: mensagemEtapa,
      mensagemInformativa,
    });
    return;
  }

  // O número total + 1 significa que todas as etapas foram confirmadas e falta concluir.
  const etapaAtual = Number(instalacao.etapaAtual);
  const instalacaoConcluida = instalacao.concluida === true;
  if (instalacaoConcluida || etapaAtual > etapas.length) {
    renderizarTelaConclusao({
      container,
      guia,
      aoConcluir,
      aoRecomecar,
      concluida: instalacaoConcluida,
      mensagemErro: mensagemConclusao,
      itensVerificacaoMarcados,
    });
    return;
  }

  const etapa = etapas.find((item) => Number(item.ordem) === etapaAtual);
  if (!etapa) {
    renderizarEstado(container, 'Não foi possível localizar a etapa atual deste guia. Tente recarregar a página.');
    return;
  }

  renderizarTelaEtapa({
    container,
    etapa,
    numeroEtapa: etapaAtual,
    totalEtapas: etapas.length,
    aoConfirmar,
    mensagemErro: mensagemEtapa,
    itensMarcados: ordensMarcadas,
    mensagemInformativa,
    etapas,
    etapasConfirmadas: Array.isArray(instalacao.etapasConfirmadas) ? instalacao.etapasConfirmadas : [],
  });
}

/**
 * Carrega o guia publicado e coordena início, retomada, etapas e conclusão.
 *
 * Usa somente o servidor para definir a etapa atual e a conclusão. O localStorage
 * guarda exclusivamente o id da instalação para localizar esse estado na API.
 *
 * @param {Object} contexto - Contexto fornecido pelo carregador da SPA.
 * @param {HTMLElement} contexto.container - Elemento raiz da rota.
 * @param {Record<string,string>} contexto.params - Parâmetros da rota, incluindo slug.
 * @returns {Promise<Function|undefined>} Limpeza da renderização atual.
 */
export async function renderizar({ container, params } = {}) {
  const slug = params?.slug;
  if (!container || !slug) return undefined;

  sequenciaRenderizacao += 1;
  const sequenciaAtual = sequenciaRenderizacao;
  slugRenderizado = slug;
  const chaveInstalacao = criarChaveInstalacao(slug);
  const estado = {
    instalacao: null,
    identificador: null,
    mostrarTelaInicial: false,
    mensagemEtapa: '',
    mensagemConclusao: '',
    mensagemInformativa: '',
    ordensMarcadas: [],
    itensVerificacaoMarcados: [],
    enviando: false,
  };
  let controladorAssistente = null;
  let promessaAssistente = null;
  let integracaoAgendada = false;
  let assistenteAtivo = true;

  carregarEstilosDoGuia();
  document.title = 'Guia de Montagem | Ecocaixas';
  container.className = 'guia-publico-container';
  renderizarEstado(container, 'Carregando guia de montagem…', 'informacao');

  /**
   * Mantém a UI de acordo com o estado em memória confirmado pelo servidor.
   * @returns {void}
   */
  function atualizarTela() {
    renderizarEstadoDaInstalacao({
      container,
      guia,
      instalacao: estado.instalacao,
      mostrarTelaInicial: estado.mostrarTelaInicial,
      mensagemEtapa: estado.mensagemEtapa,
      mensagemConclusao: estado.mensagemConclusao,
      mensagemInformativa: estado.mensagemInformativa,
      ordensMarcadas: estado.ordensMarcadas,
      itensVerificacaoMarcados: estado.itensVerificacaoMarcados,
      aoIniciar: iniciarInstalacao,
      aoContinuar: continuarInstalacao,
      aoConfirmar: confirmarEtapa,
      aoConcluir: concluirInstalacao,
      aoRecomecar: recomecarMontagem,
    });

    integrarAssistente();
  }

  /**
   * Carrega o módulo auxiliar sem permitir que uma falha afete o fluxo do guia.
   * @returns {void}
   */
  function integrarAssistente() {
    if (!assistenteAtivo) return;
    if (controladorAssistente) {
      controladorAssistente.renderizar();
      return;
    }

    if (!promessaAssistente) {
      promessaAssistente = import('./assistente.js')
        .then(({ criarAssistente }) => {
          if (!assistenteAtivo) return null;
          controladorAssistente = criarAssistente({ container, obterContexto: obterContextoAssistente });
          return controladorAssistente;
        })
        .catch(() => {
          console.warn('O painel de ajuda não pôde ser carregado; o guia continua disponível.');
          return null;
        });
    }

    if (integracaoAgendada) return;
    integracaoAgendada = true;
    promessaAssistente.then((controlador) => {
      if (assistenteAtivo && controlador && renderizacaoContinuaAtiva(sequenciaAtual)) {
        controlador.renderizar();
      }
    });
  }

  /**
   * Fornece ao assistente o estado atual sem delegar a ele o progresso da montagem.
   * @returns {Object} Guia, instalação e etapa confirmada pelo servidor.
   */
  function obterContextoAssistente() {
    const etapas = Array.isArray(guia?.etapas) ? guia.etapas : [];
    const etapaAtual = Number(estado.instalacao?.etapaAtual);
    const etapa = estado.instalacao?.concluida !== true
      ? etapas.find((item) => Number(item.ordem) === etapaAtual)
      : null;
    return {
      guia,
      instalacao: estado.instalacao,
      identificador: estado.identificador,
      etapa: etapa || null,
    };
  }

  /**
   * Abre a etapa recuperada do servidor após a pessoa escolher continuar.
   *
   * A consulta da instalação já ocorreu durante o carregamento da rota; este
   * controle apenas fecha a abertura e desenha o estado recebido da API.
   *
   * @returns {void}
   */
  function continuarInstalacao() {
    estado.mostrarTelaInicial = false;
    atualizarTela();
  }

  /**
   * Descarta o identificador concluído e volta à tela para iniciar uma nova instalação.
   * @returns {void}
   */
  function recomecarMontagem() {
    removerIdentificadorInstalacao(chaveInstalacao);
    estado.identificador = null;
    estado.instalacao = null;
    estado.mostrarTelaInicial = false;
    estado.mensagemEtapa = '';
    estado.mensagemConclusao = '';
    estado.mensagemInformativa = '';
    estado.ordensMarcadas = [];
    estado.itensVerificacaoMarcados = [];
    atualizarTela();
  }

  /**
   * Cria uma instalação no servidor e guarda somente o id para futuras retomadas.
   * @returns {Promise<void>}
   */
  async function iniciarInstalacao() {
    if (estado.enviando) return;
    estado.enviando = true;
    estado.mensagemEtapa = '';
    estado.mensagemInformativa = '';

    try {
      const novaInstalacao = await api.post('/api/instalacoes', { slug });
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;

      estado.identificador = novaInstalacao.id;
      estado.instalacao = novaInstalacao;
      if (!salvarIdentificadorInstalacao(chaveInstalacao, novaInstalacao.id)) {
        estado.mensagemInformativa = 'A montagem começou, mas este navegador não conseguiu salvar o código para retomada.';
      }
      atualizarTela();
    } catch (erro) {
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;
      estado.mensagemEtapa = obterMensagemErro(erro, 'Não foi possível iniciar a montagem. Tente novamente.');
      atualizarTela();
    } finally {
      estado.enviando = false;
    }
  }

  /**
   * Envia somente as ordens marcadas e adota o próximo estado devolvido pela API.
   * @param {number[]} ordensItensMarcados - Ordens dos itens selecionados na etapa.
   * @returns {Promise<void>}
   */
  async function confirmarEtapa(ordensItensMarcados) {
    if (estado.enviando || !estado.identificador || !estado.instalacao) return;
    estado.enviando = true;
    estado.ordensMarcadas = ordensItensMarcados;
    estado.mensagemEtapa = '';
    estado.mensagemInformativa = '';
    const ordemEtapa = Number(estado.instalacao.etapaAtual);
    const caminho = `/api/instalacoes/${encodeURIComponent(estado.identificador)}/etapas/${ordemEtapa}/confirmar`;

    try {
      estado.instalacao = await api.post(caminho, { itens: ordensItensMarcados });
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;

      estado.mensagemEtapa = '';
      estado.ordensMarcadas = [];
      atualizarTela();
    } catch (erro) {
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;
      estado.mensagemEtapa = obterMensagemErro(erro, 'O servidor não confirmou esta etapa. Confira o checklist e tente novamente.');
      atualizarTela();
    } finally {
      estado.enviando = false;
    }
  }

  /**
   * Registra a conclusão no servidor sem inferir sucesso pelo estado da tela.
   * @returns {Promise<void>}
   */
  async function concluirInstalacao(itensVerificacaoMarcados = []) {
    if (estado.enviando || !estado.identificador) return;
    estado.enviando = true;
    estado.mensagemConclusao = '';
    estado.itensVerificacaoMarcados = itensVerificacaoMarcados;
    const caminho = `/api/instalacoes/${encodeURIComponent(estado.identificador)}/concluir`;

    try {
      const resposta = await api.post(caminho);
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;

      estado.instalacao = { ...estado.instalacao, ...resposta, concluida: true };
      atualizarTela();
    } catch (erro) {
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return;
      estado.mensagemConclusao = obterMensagemErro(erro, 'Não foi possível concluir a instalação. Tente novamente.');
      atualizarTela();
    } finally {
      estado.enviando = false;
    }
  }

  let guia;
  try {
    guia = await api.get(`/api/guias/${encodeURIComponent(slug)}`);
  } catch (erro) {
    if (!renderizacaoContinuaAtiva(sequenciaAtual)) return undefined;
    document.title = 'Guia não encontrado | Ecocaixas';
    const mensagem = erro?.status === 404
      ? MENSAGEM_GUIA_INDISPONIVEL
      : obterMensagemErro(erro, 'Não foi possível carregar este guia. Confira a conexão e tente novamente.');
    renderizarEstado(container, mensagem);
    return () => { sequenciaRenderizacao += 1; };
  }

  document.title = `${guia.produto?.nome || 'Guia de montagem'} | Ecocaixas`;

  // O guia precisa estar disponível antes de saber se uma instalação salva ainda pode ser retomada.
  const identificadorSalvo = lerIdentificadorInstalacao(chaveInstalacao);
  if (identificadorSalvo) {
    try {
      const instalacaoSalva = await api.get(`/api/instalacoes/${encodeURIComponent(identificadorSalvo)}`);
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return undefined;

      if (instalacaoSalva.slug !== slug) {
        removerIdentificadorInstalacao(chaveInstalacao);
      } else {
        estado.identificador = identificadorSalvo;
        estado.instalacao = instalacaoSalva;
        estado.mostrarTelaInicial = instalacaoSalva.concluida !== true;
      }
    } catch (erro) {
      if (!renderizacaoContinuaAtiva(sequenciaAtual)) return undefined;
      if (erro?.status === 404 || erro?.status === 400) {
        // Um id removido ou malformado não deve impedir a pessoa de iniciar de novo.
        removerIdentificadorInstalacao(chaveInstalacao);
      } else {
        renderizarEstado(container, obterMensagemErro(erro, 'Não foi possível recuperar sua montagem. Tente novamente.'));
        return () => { sequenciaRenderizacao += 1; };
      }
    }
  }

  if (!renderizacaoContinuaAtiva(sequenciaAtual)) return undefined;
  atualizarTela();

  return () => {
    assistenteAtivo = false;
    controladorAssistente?.desmontar();
    if (renderizacaoContinuaAtiva(sequenciaAtual)) sequenciaRenderizacao += 1;
  };
}
