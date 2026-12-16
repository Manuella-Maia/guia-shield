import { api } from '../../../js/api.js';

const LIMITES_FAQ = { pergunta: 200, palavrasChave: 300, resposta: 4000, fonte: 100 };
const LIMITE_PERGUNTAS_FAQ = 30;

/** Replica a normalização do servidor para detectar palavras-chave sem termos válidos. */
function normalizarPalavrasChave(texto) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cria elementos de interface mantendo conteúdo recebido como texto simples. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Converte erros HTTP e de negócio em mensagens compreensíveis para o formulário. */
function obterMensagemErroFaq(erro) {
  if (erro?.status === 401) return 'Sua sessão expirou. Entre novamente.';
  if (erro?.status === 409 && erro.codigo === 'GUIA_PUBLICADO') return 'Despublique antes de editar.';
  return erro?.message || 'Não foi possível salvar o FAQ.';
}

/** Cria campo de FAQ e aplica o tamanho máximo previsto no contrato da API. */
function criarCampoFormulario(rotulo, nome, tipo, limite) {
  const grupo = criarElemento('label', 'admin-field');
  grupo.append(criarElemento('span', '', rotulo));
  const controle = document.createElement(tipo);
  controle.name = nome;
  if (limite) controle.maxLength = limite;
  if (tipo === 'textarea') controle.rows = 4;
  grupo.append(controle);
  return { grupo, controle };
}

/** Monta um cartão de pergunta com as ações permitidas no estado atual do guia. */
function criarCartaoPergunta(pergunta, indice, permiteEdicao, editarPergunta, excluirPergunta) {
  const cartao = criarElemento('article', 'admin-faq-card');
  const cabecalho = criarElemento('div', 'admin-faq-heading');
  cabecalho.append(
    criarElemento('span', 'faq-mark', '?'),
    criarElemento('h3', '', pergunta.pergunta),
  );
  cartao.append(cabecalho, criarElemento('p', 'faq-answer', pergunta.resposta));
  cartao.append(criarElemento('p', 'admin-faq-meta', `Palavras-chave: ${pergunta.palavrasChave}`));
  if (pergunta.fonte) cartao.append(criarElemento('p', 'admin-faq-source', `Fonte: ${pergunta.fonte}`));

  const acoes = criarElemento('div', 'admin-actions');
  const botaoEditar = criarElemento('button', 'admin-button secondary', 'Editar');
  botaoEditar.type = 'button';
  botaoEditar.disabled = !permiteEdicao;
  botaoEditar.addEventListener('click', () => editarPergunta(pergunta, indice));

  const botaoExcluir = criarElemento('button', 'admin-button danger', 'Excluir');
  botaoExcluir.type = 'button';
  botaoExcluir.disabled = !permiteEdicao;
  botaoExcluir.addEventListener('click', () => excluirPergunta(pergunta, indice));
  acoes.append(botaoEditar, botaoExcluir);
  cartao.append(acoes);
  return cartao;
}

/** Lê valores dos controles e converte campos opcionais para null no payload. */
function extrairDadosFormulario(controles) {
  return {
    etapaOrdem: controles.etapaOrdem.value ? Number(controles.etapaOrdem.value) : null,
    pergunta: controles.pergunta.value.trim(),
    palavrasChave: controles.palavrasChave.value.trim(),
    resposta: controles.resposta.value.trim(),
    fonte: controles.fonte.value.trim() || null,
  };
}

/** Retorna erros associados ao nome do campo para destacar cada controle inválido. */
export function validarPergunta(dados) {
  // Cada erro guarda o nome do controle para exibir a mensagem global e marcar o campo correspondente.
  const erros = [];
  if (!dados.pergunta) erros.push(['pergunta', 'Informe a pergunta.']);
  if (dados.pergunta.length > LIMITES_FAQ.pergunta) erros.push(['pergunta', `Use até ${LIMITES_FAQ.pergunta} caracteres.`]);
  if (!normalizarPalavrasChave(dados.palavrasChave)) {
    erros.push(['palavrasChave', 'Informe ao menos uma palavra-chave válida (letras ou números).']);
  }
  if (dados.palavrasChave.length > LIMITES_FAQ.palavrasChave) erros.push(['palavrasChave', `Use até ${LIMITES_FAQ.palavrasChave} caracteres.`]);
  if (!dados.resposta) erros.push(['resposta', 'Informe a resposta.']);
  if (dados.resposta.length > LIMITES_FAQ.resposta) erros.push(['resposta', `Use até ${LIMITES_FAQ.resposta} caracteres.`]);
  if (dados.fonte?.length > LIMITES_FAQ.fonte) erros.push(['fonte', `Use até ${LIMITES_FAQ.fonte} caracteres.`]);
  return erros;
}

/** Garante que a coleção completa respeite o máximo aceito pelo endpoint. */
export function validarQuantidadePerguntas(quantidade) {
  return quantidade > LIMITE_PERGUNTAS_FAQ
    ? `O FAQ aceita até ${LIMITE_PERGUNTAS_FAQ} perguntas. Remova uma pergunta antes de adicionar outra.`
    : null;
}

/** Carrega, lista e permite incluir, editar ou remover perguntas do FAQ do produto. */
export async function renderFaq(container, produto, aoSalvar = () => {}, { aoNaoAutorizado } = {}) {
  // O índice -1 representa uma pergunta nova; outros índices identificam edição na coleção atual.
  let detalhe;
  let indiceEmEdicao = -1;
  const feedback = criarElemento('p', 'admin-feedback');
  feedback.hidden = true;
  const listaPerguntas = criarElemento('div', 'admin-list');
  const formulario = criarElemento('form', 'admin-form');
  formulario.noValidate = true;

  // A lista de campos é declarativa para manter rótulos, nomes e limites alinhados.
  const campos = [
    criarCampoFormulario('Pergunta', 'pergunta', 'input', LIMITES_FAQ.pergunta),
    criarCampoFormulario('Palavras-chave', 'palavrasChave', 'input', LIMITES_FAQ.palavrasChave),
    criarCampoFormulario('Resposta', 'resposta', 'textarea', LIMITES_FAQ.resposta),
    criarCampoFormulario('Fonte', 'fonte', 'input', LIMITES_FAQ.fonte),
  ];
  // Indexar por `name` permite acessar o controle pelo campo do payload sem seletores de DOM.
  const controles = Object.fromEntries(campos.map(({ controle }) => [controle.name, controle]));
  campos.forEach(({ grupo }) => formulario.append(grupo));

  const campoEtapa = criarElemento('label', 'admin-field');
  campoEtapa.append(criarElemento('span', '', 'Etapa relacionada (opcional)'));
  const seletorEtapa = document.createElement('select');
  seletorEtapa.name = 'etapaOrdem';
  seletorEtapa.append(new Option('Geral', ''));
  controles.etapaOrdem = seletorEtapa;
  campoEtapa.append(seletorEtapa);
  formulario.append(campoEtapa);

  const listaErros = criarElemento('div', 'admin-errors');
  listaErros.setAttribute('role', 'alert');
  const botaoSalvar = criarElemento('button', 'admin-button', 'Salvar pergunta');
  botaoSalvar.type = 'submit';
  const botaoCancelar = criarElemento('button', 'admin-button secondary', 'Cancelar edição');
  botaoCancelar.type = 'button';
  botaoCancelar.hidden = true;
  formulario.append(listaErros, botaoSalvar, botaoCancelar);

  /** Exibe o resultado da última ação em uma área comum do formulário. */
  function mostrarFeedback(mensagem, erro = false) {
    feedback.textContent = mensagem;
    feedback.hidden = !mensagem;
    feedback.classList.toggle('is-error', erro);
  }

  /** Remove mensagens e atributos de acessibilidade associados à validação anterior. */
  function limparErrosFormulario() {
    listaErros.replaceChildren();
    Object.values(controles).forEach((controle) => {
      controle.removeAttribute('aria-invalid');
      controle.closest('.admin-field')?.querySelectorAll('.admin-field-error').forEach((erro) => erro.remove());
    });
  }

  /** Finaliza inclusão/edição e devolve os controles aos valores iniciais. */
  function limparFormulario() {
    formulario.reset();
    indiceEmEdicao = -1;
    botaoSalvar.textContent = 'Salvar pergunta';
    botaoCancelar.hidden = true;
    limparErrosFormulario();
  }

  /** Preenche controles e guarda o índice para que o próximo submit substitua a pergunta certa. */
  function preencherFormulario(pergunta, indice) {
    indiceEmEdicao = indice;
    ['pergunta', 'palavrasChave', 'resposta', 'fonte'].forEach((nome) => {
      controles[nome].value = pergunta[nome] || '';
    });
    controles.etapaOrdem.value = pergunta.etapaOrdem || '';
    botaoSalvar.textContent = 'Salvar alterações';
    botaoCancelar.hidden = false;
    limparErrosFormulario();
    formulario.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Recria os cartões usando a coleção mais recente e respeita o bloqueio de guia publicado. */
  function desenharPerguntas() {
    listaPerguntas.replaceChildren();
    if (!detalhe.faq.length) {
      listaPerguntas.append(criarElemento('p', 'admin-empty', 'Nenhuma pergunta cadastrada.'));
      return;
    }

    // Guias publicados continuam consultáveis, mas não podem sofrer alterações nesta tela.
    const permiteEdicao = detalhe.produto.statusGuia !== 'PUBLICADO';
    detalhe.faq.forEach((pergunta, indice) => {
      const editarPergunta = (registro, posicao) => preencherFormulario(registro, posicao);
      const excluirPergunta = async (registro, posicao) => {
        if (!window.confirm(`Excluir a pergunta “${registro.pergunta}”?`)) return;
        await salvarPerguntas(detalhe.faq.filter((_, indiceAtual) => indiceAtual !== posicao));
      };
      listaPerguntas.append(criarCartaoPergunta(pergunta, indice, permiteEdicao, editarPergunta, excluirPergunta));
    });
  }

  /** Exibe falhas da API e envia sessão expirada ao roteador. */
  function tratarErroApi(erro) {
    mostrarFeedback(obterMensagemErroFaq(erro), true);
    if (erro?.status === 401) {
      if (aoNaoAutorizado) aoNaoAutorizado();
      else window.dispatchEvent(new CustomEvent('admin:unauthorized'));
    }
  }

  /** Envia a coleção completa; a resposta substitui o estado local para manter IDs do servidor. */
  async function salvarPerguntas(perguntas) {
    botaoSalvar.disabled = true;
    mostrarFeedback('Salvando…');
    try {
      // A API substitui todas as perguntas e pode gerar novos IDs; adotamos a resposta retornada.
      detalhe = await api.put(`/api/admin/produtos/${produto.id}/faq`, { faq: perguntas });
      limparFormulario();
      desenharPerguntas();
      mostrarFeedback('FAQ salvo.');
      aoSalvar(detalhe);
    } catch (erro) {
      tratarErroApi(erro);
    } finally {
      botaoSalvar.disabled = false;
    }
  }

  // Valida antes de enviar e mantém a identidade da pergunta quando uma edição é salva.
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    limparErrosFormulario();
    const dados = extrairDadosFormulario(controles);

    if (detalhe.produto.statusGuia === 'PUBLICADO') {
      mostrarFeedback('Despublique antes de editar.', true);
      return;
    }

    const errosValidacao = validarPergunta(dados);
    if (errosValidacao.length) {
      errosValidacao.forEach(([nome, mensagem]) => {
        listaErros.append(criarElemento('p', 'is-error', mensagem));
        controles[nome].setAttribute('aria-invalid', 'true');
        const avisoCampo = criarElemento('small', 'admin-field-error', mensagem);
        avisoCampo.setAttribute('role', 'alert');
        controles[nome].closest('.admin-field')?.append(avisoCampo);
      });
      return;
    }

    // A cópia evita alterar a lista exibida antes da confirmação do backend.
    const novasPerguntas = [...detalhe.faq];
    if (indiceEmEdicao < 0) novasPerguntas.push(dados);
    else novasPerguntas[indiceEmEdicao] = { ...dados, id: detalhe.faq[indiceEmEdicao].id };

    const mensagemLimite = validarQuantidadePerguntas(novasPerguntas.length);
    if (mensagemLimite) {
      const mensagem = mensagemLimite;
      listaErros.append(criarElemento('p', 'is-error', mensagem));
      mostrarFeedback(mensagem, true);
      return;
    }

    await salvarPerguntas(novasPerguntas);
  });

  botaoCancelar.addEventListener('click', limparFormulario);
  container.replaceChildren(
    criarElemento('h2', '', 'FAQ'),
    feedback,
    listaPerguntas,
    criarElemento('h3', '', 'Adicionar ou editar pergunta'),
    formulario,
  );

  try {
    // O detalhe fornece status, FAQ e etapas; estas últimas preenchem o seletor de vínculo.
    detalhe = await api.get(`/api/admin/produtos/${produto.id}`);
    detalhe.etapas.forEach((etapa) => {
      seletorEtapa.add(new Option(`${etapa.ordem}. ${etapa.titulo}`, String(etapa.ordem)));
    });
    if (detalhe.produto.statusGuia === 'PUBLICADO') {
      formulario.querySelectorAll('input, textarea, select, button').forEach((controle) => {
        controle.disabled = true;
      });
    }
    desenharPerguntas();
  } catch (erro) {
    tratarErroApi(erro);
  }

  return () => {};
}
