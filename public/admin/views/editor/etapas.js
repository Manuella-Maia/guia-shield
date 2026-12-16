import { api } from '../../../js/api.js';

const LIMITE_ITENS_CHECKLIST = 15;
const LIMITE_ETAPAS = 30;
const LIMITE_CARACTERES_CHECKLIST = 200;
const LIMITE_CARACTERES_TITULO = 120;
const LIMITE_CARACTERES_TEXTO = 4000;
const LIMITE_CARACTERES_ALERTA = 300;

/** Cria elementos com texto seguro para exibir conteúdo recebido da API. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Traduz os códigos de falha da API em mensagens que orientam a pessoa usuária. */
function obterMensagemErroEtapas(erro) {
  if (erro?.status === 401) return 'Sua sessão expirou. Entre novamente.';
  if (erro?.status === 409 && erro.codigo === 'GUIA_PUBLICADO') return 'Despublique antes de editar.';
  if (erro?.status === 400) return 'Confira os campos destacados e os limites informados.';
  return erro?.message || 'Não foi possível carregar as etapas.';
}

/** Cria um campo rotulado e aplica limites e dicas específicos daquele controle. */
function criarCampoFormulario(rotulo, nome, configuracao = {}) {
  const { tag = 'input', limite, ajuda } = configuracao;
  const grupo = criarElemento('label', 'admin-field');
  grupo.append(criarElemento('span', '', rotulo));

  const controle = document.createElement(tag);
  controle.name = nome;
  if (limite) controle.maxLength = limite;
  if (tag === 'textarea') controle.rows = nome === 'texto' ? 5 : 4;
  grupo.append(controle);

  if (ajuda) grupo.append(criarElemento('small', '', ajuda));
  return { grupo, controle };
}

/** Converte a caixa multilinha no formato de lista esperado pelo backend. */
function normalizarLinhasChecklist(texto) {
  // Linhas vazias e espaços nas pontas não são itens válidos no contrato da API.
  return texto.split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
}

/** Verifica limites do contrato da API antes de tentar salvar a etapa. */
function validarEtapa(etapa) {
  // Valida no cliente antes do PUT para mostrar limites junto ao formulário.
  const erros = [];
  if (etapa.checklist.length > LIMITE_ITENS_CHECKLIST) {
    erros.push(`O checklist aceita até ${LIMITE_ITENS_CHECKLIST} itens.`);
  }
  if (etapa.checklist.some((item) => item.length > LIMITE_CARACTERES_CHECKLIST)) {
    erros.push(`Cada item do checklist aceita até ${LIMITE_CARACTERES_CHECKLIST} caracteres.`);
  }
  if (etapa.titulo.length > LIMITE_CARACTERES_TITULO) {
    erros.push(`O título aceita até ${LIMITE_CARACTERES_TITULO} caracteres.`);
  }
  if (etapa.texto.length > LIMITE_CARACTERES_TEXTO) {
    erros.push(`O texto aceita até ${LIMITE_CARACTERES_TEXTO} caracteres.`);
  }
  if (etapa.alerta && etapa.alerta.length > LIMITE_CARACTERES_ALERTA) {
    erros.push(`O alerta aceita até ${LIMITE_CARACTERES_ALERTA} caracteres.`);
  }
  return erros;
}

/** Garante que a coleção completa não exceda o limite aceito pelo endpoint. */
export function validarQuantidadeEtapas(quantidade) {
  return quantidade > LIMITE_ETAPAS
    ? `O guia aceita até ${LIMITE_ETAPAS} etapas. Remova uma etapa antes de adicionar outra.`
    : null;
}

/** Desenha o resumo da etapa e seus botões, bloqueando ações em guias publicados. */
function criarCartaoEtapa(etapa, indice, detalhe, callbacks) {
  const { editarEtapa, excluirEtapa, moverEtapa, somenteLeitura } = callbacks;
  const cartao = criarElemento('article', 'admin-step-card');
  cartao.dataset.etapaOrdem = String(etapa.ordem);
  const cabecalho = criarElemento('div', 'admin-step-heading');
  cabecalho.append(criarElemento('span', 'admin-step-number', String(indice + 1)));

  // O cabeçalho reúne título e alertas visuais que ajudam a localizar pendências rapidamente.
  const identificacao = criarElemento('div', 'admin-step-name');
  identificacao.append(criarElemento('h3', '', etapa.titulo || 'Etapa sem título'));
  const marcadores = criarElemento('div', 'admin-step-badges');
  if (etapa.critica) marcadores.append(criarElemento('span', 'step-badge critical', 'Etapa crítica'));
  if (etapa.alerta) marcadores.append(criarElemento('span', 'step-badge warning', 'Alerta'));
  if (etapa.critica && !etapa.checklist.length) {
    marcadores.append(criarElemento('span', 'step-badge missing', 'Checklist pendente'));
  }
  identificacao.append(marcadores);
  cabecalho.append(identificacao);
  cartao.append(cabecalho, criarElemento('p', 'admin-step-text', etapa.texto));

  if (etapa.alerta) cartao.append(criarElemento('p', 'admin-step-alert', etapa.alerta));

  // O checklist é exibido como lista para leitura, embora seja editado como texto multilinha.
  const painelChecklist = criarElemento('div', 'admin-step-checklist');
  const quantidadeItens = etapa.checklist.length;
  const rotuloQuantidade = quantidadeItens === 1 ? '1 item' : `${quantidadeItens} itens`;
  painelChecklist.append(
    criarElemento('strong', '', 'Checklist'),
    criarElemento('span', 'admin-muted', rotuloQuantidade),
  );
  if (quantidadeItens) {
    const listaChecklist = document.createElement('ul');
    etapa.checklist.forEach((item) => listaChecklist.append(criarElemento('li', '', item)));
    painelChecklist.append(listaChecklist);
  } else {
    painelChecklist.append(criarElemento('p', 'admin-muted', 'Nenhum item de checklist.'));
  }
  cartao.append(painelChecklist);

  const descricaoImagem = etapa.imagem ? `Imagem: ${etapa.imagem}` : 'Imagem: não informada';
  cartao.append(criarElemento('p', 'admin-step-image', descricaoImagem));

  // Subir/descer altera a posição relativa e são desativados nas extremidades da lista.
  const acoes = criarElemento('div', 'admin-actions');
  const botaoSubir = criarElemento('button', 'admin-button secondary', 'Subir');
  botaoSubir.type = 'button';
  botaoSubir.disabled = indice === 0 || somenteLeitura;
  botaoSubir.setAttribute('aria-label', `Mover etapa ${indice + 1} para cima`);
  botaoSubir.addEventListener('click', () => moverEtapa(indice, -1));

  const botaoDescer = criarElemento('button', 'admin-button secondary', 'Descer');
  botaoDescer.type = 'button';
  botaoDescer.disabled = indice === detalhe.etapas.length - 1 || somenteLeitura;
  botaoDescer.setAttribute('aria-label', `Mover etapa ${indice + 1} para baixo`);
  botaoDescer.addEventListener('click', () => moverEtapa(indice, 1));

  const botaoEditar = criarElemento('button', 'admin-button secondary', 'Editar');
  botaoEditar.type = 'button';
  botaoEditar.disabled = somenteLeitura;
  botaoEditar.addEventListener('click', () => editarEtapa(etapa, indice));

  const botaoExcluir = criarElemento('button', 'admin-button danger', 'Excluir');
  botaoExcluir.type = 'button';
  botaoExcluir.disabled = somenteLeitura;
  botaoExcluir.addEventListener('click', () => excluirEtapa(etapa, indice));

  acoes.append(botaoSubir, botaoDescer, botaoEditar, botaoExcluir);
  cartao.append(acoes);
  return cartao;
}

/** Constrói o objeto que será enviado ao backend a partir dos controles do formulário. */
function criarPayloadEtapa(controles, etapaCritica) {
  return {
    titulo: controles.titulo.value.trim(),
    texto: controles.texto.value.trim(),
    alerta: controles.alerta.value.trim() || null,
    critica: etapaCritica.checked,
    // A imagem não é editável nesta branch; o nome carregado é mantido no controle oculto.
    imagem: controles.imagem.value || null,
    checklist: normalizarLinhasChecklist(controles.checklist.value),
  };
}

/** Carrega e oferece operações CRUD para as etapas de montagem de um produto. */
export async function renderEtapas(container, produto, aoSalvar = () => {}, { aoNaoAutorizado } = {}) {
  // `detalhe` é substituído pela resposta da API após cada alteração; índice -1 significa inclusão.
  let detalhe;
  let indiceEmEdicao = -1;

  const feedback = criarElemento('p', 'admin-feedback');
  const listaEtapas = criarElemento('div', 'admin-list');
  const formulario = criarElemento('form', 'admin-form');
  formulario.noValidate = true;

  // Os campos correspondem ao contrato da etapa; imagem fica oculta para preservar o nome existente.
  const campoTitulo = criarCampoFormulario('Título', 'titulo', { limite: LIMITE_CARACTERES_TITULO });
  const campoTexto = criarCampoFormulario('Texto', 'texto', { tag: 'textarea', limite: LIMITE_CARACTERES_TEXTO });
  const campoAlerta = criarCampoFormulario('Alerta', 'alerta', { limite: LIMITE_CARACTERES_ALERTA });
  const campoChecklist = criarCampoFormulario('Checklist (um item por linha)', 'checklist', {
    tag: 'textarea',
    ajuda: `Até ${LIMITE_ITENS_CHECKLIST} itens, com ${LIMITE_CARACTERES_CHECKLIST} caracteres por item.`,
  });
  const controles = {
    titulo: campoTitulo.controle,
    texto: campoTexto.controle,
    alerta: campoAlerta.controle,
    checklist: campoChecklist.controle,
    imagem: document.createElement('input'),
  };
  formulario.append(campoTitulo.grupo, campoTexto.grupo, campoAlerta.grupo, campoChecklist.grupo);

  const etapaCritica = document.createElement('input');
  etapaCritica.type = 'checkbox';
  etapaCritica.name = 'critica';
  const campoEtapaCritica = criarElemento('label', 'admin-check');
  campoEtapaCritica.append(etapaCritica, criarElemento('span', '', 'Etapa crítica'));
  formulario.append(campoEtapaCritica);

  controles.imagem.type = 'hidden';
  controles.imagem.name = 'imagem';
  formulario.append(controles.imagem);

  const listaErros = criarElemento('div', 'admin-errors');
  listaErros.setAttribute('role', 'alert');
  const botaoSalvar = criarElemento('button', 'admin-button', 'Salvar etapa');
  botaoSalvar.type = 'submit';
  const botaoCancelar = criarElemento('button', 'admin-button secondary', 'Cancelar edição');
  botaoCancelar.type = 'button';
  botaoCancelar.hidden = true;
  formulario.append(listaErros, botaoSalvar, botaoCancelar);

  /** Exibe confirmação ou falha da última operação sem reconstruir o formulário. */
  function mostrarFeedback(mensagem, erro = false) {
    feedback.textContent = mensagem;
    feedback.hidden = !mensagem;
    feedback.classList.toggle('is-error', erro);
  }

  /** Retorna o formulário ao modo inclusão e limpa o índice da etapa em edição. */
  function limparFormulario() {
    formulario.reset();
    controles.imagem.value = '';
    indiceEmEdicao = -1;
    botaoSalvar.textContent = 'Salvar etapa';
    botaoCancelar.hidden = true;
    listaErros.replaceChildren();
  }

  /** Copia uma etapa existente para os campos, convertendo checklist em linhas de texto. */
  function preencherFormulario(etapa, indice) {
    indiceEmEdicao = indice;
    controles.titulo.value = etapa.titulo;
    controles.texto.value = etapa.texto;
    controles.alerta.value = etapa.alerta || '';
    etapaCritica.checked = etapa.critica;
    controles.imagem.value = etapa.imagem || '';
    // A API entrega uma lista; a caixa de texto apresenta um item por linha para edição.
    controles.checklist.value = etapa.checklist.join('\n');
    botaoSalvar.textContent = 'Salvar alterações';
    botaoCancelar.hidden = false;
    listaErros.replaceChildren();
    formulario.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Recria os cartões a partir do estado atual, inclusive os botões de edição e ordem. */
  function desenharListaEtapas() {
    listaEtapas.replaceChildren();
    if (!detalhe.etapas.length) {
      listaEtapas.append(criarElemento('p', 'admin-empty', 'Nenhuma etapa cadastrada.'));
      return;
    }

    const somenteLeitura = detalhe.produto.statusGuia === 'PUBLICADO';
    detalhe.etapas.forEach((etapa, indice) => {
      // Os cartões não fazem requisições diretamente: delegam ações a este escopo e ao salvamento.
      const callbacks = {
        somenteLeitura,
        editarEtapa: (etapaSelecionada, indiceSelecionado) => preencherFormulario(etapaSelecionada, indiceSelecionado),
        excluirEtapa: async (etapaSelecionada, indiceSelecionado) => {
          // A confirmação evita exclusões acidentais; o PUT recebe a coleção sem o item escolhido.
          const nomeEtapa = etapaSelecionada.titulo || `Etapa ${indiceSelecionado + 1}`;
          if (!window.confirm(`Excluir a etapa “${nomeEtapa}”?`)) return;
          await salvarEtapas(detalhe.etapas.filter((_, indiceAtual) => indiceAtual !== indiceSelecionado));
        },
        moverEtapa: async (indiceAtual, deslocamento) => {
          // Cria uma cópia e troca dois índices para não alterar o estado anterior antes do PUT.
          const novasEtapas = [...detalhe.etapas];
          const indiceDestino = indiceAtual + deslocamento;
          [novasEtapas[indiceAtual], novasEtapas[indiceDestino]] = [novasEtapas[indiceDestino], novasEtapas[indiceAtual]];
          await salvarEtapas(novasEtapas);
        },
      };
      listaEtapas.append(criarCartaoEtapa(etapa, indice, detalhe, callbacks));
    });
  }

  /** Mostra falhas do servidor e encaminha 401 ao roteador para voltar ao login. */
  function tratarErroDaApi(erro) {
    mostrarFeedback(obterMensagemErroEtapas(erro), true);
    if (erro?.status === 401) {
      if (aoNaoAutorizado) aoNaoAutorizado();
      else window.dispatchEvent(new CustomEvent('admin:unauthorized'));
    }
  }

  /** Persiste a coleção completa e redesenha a tela com o detalhe retornado pelo servidor. */
  async function salvarEtapas(etapas) {
    botaoSalvar.disabled = true;
    mostrarFeedback('Salvando…');
    try {
      // A API substitui a coleção inteira; usar a resposta mantém a ordem e os dados do servidor como fonte da verdade.
      detalhe = await api.put(`/api/admin/produtos/${produto.id}/etapas`, { etapas });
      limparFormulario();
      desenharListaEtapas();
      mostrarFeedback('Etapas salvas.');
      aoSalvar(detalhe);
    } catch (erro) {
      tratarErroDaApi(erro);
    } finally {
      botaoSalvar.disabled = false;
    }
  }

  // O envio decide entre adicionar ou substituir pelo índice, depois de validar todos os limites.
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    listaErros.replaceChildren();
    const etapa = criarPayloadEtapa(controles, etapaCritica);
    const errosValidacao = validarEtapa(etapa);

    if (detalhe.produto.statusGuia === 'PUBLICADO') {
      mostrarFeedback('Despublique antes de editar.', true);
      return;
    }
    if (errosValidacao.length) {
      errosValidacao.forEach((mensagem) => listaErros.append(criarElemento('p', 'is-error', mensagem)));
      return;
    }

    // Não alteramos a coleção em memória até o servidor confirmar o PUT.
    const novasEtapas = [...detalhe.etapas];
    if (indiceEmEdicao < 0) novasEtapas.push(etapa);
    else novasEtapas[indiceEmEdicao] = etapa;

    const mensagemLimite = validarQuantidadeEtapas(novasEtapas.length);
    if (mensagemLimite) {
      listaErros.append(criarElemento('p', 'is-error', mensagemLimite));
      return;
    }

    await salvarEtapas(novasEtapas);
  });
  botaoCancelar.addEventListener('click', limparFormulario);

  container.replaceChildren(
    criarElemento('h2', '', 'Montagem'),
    feedback,
    listaEtapas,
    criarElemento('h3', '', 'Adicionar ou editar etapa'),
    formulario,
  );

  try {
    // O GET ao entrar evita editar uma cópia antiga se outra tela já alterou o produto.
    detalhe = await api.get(`/api/admin/produtos/${produto.id}`);
    if (detalhe.produto.statusGuia === 'PUBLICADO') {
      formulario.querySelectorAll('input, textarea, button').forEach((controle) => { controle.disabled = true; });
    }
    desenharListaEtapas();
  } catch (erro) {
    tratarErroDaApi(erro);
  }

  return () => {};
}
