const ICONES_PREDEFINIDOS = {
  peca: [
    { termos: ['tampa', 'caixa', 'corpo'], classe: 'bi-box-seam' },
    { termos: ['bloco', 'septo'], classe: 'bi-bricks' },
    { termos: ['sifao'], classe: 'bi-water' },
    { termos: ['anel', 'vedacao'], classe: 'bi-circle' },
    { termos: ['tubo', 'pvc'], classe: 'bi-arrow-left-right' },
  ],
  ferramenta: [
    { termos: ['nivel', 'trena', 'regua'], classe: 'bi-rulers' },
    { termos: ['pa', 'enxada', 'martelo'], classe: 'bi-hammer' },
    { termos: ['chave', 'ferramenta'], classe: 'bi-wrench-adjustable' },
    { termos: ['furadeira', 'serra'], classe: 'bi-tools' },
    { termos: ['adesivo', 'cola'], classe: 'bi-droplet' },
    { termos: ['areia', 'brita'], classe: 'bi-box' },
  ],
};

/**
 * Cria um elemento da tela e aplica somente conteúdo textual, sem interpretar
 * texto vindo do guia como marcação HTML.
 *
 * @param {string} tag - Nome da tag HTML a criar.
 * @param {string} classe - Classes CSS do elemento.
 * @param {string} [texto] - Texto opcional a exibir.
 * @returns {HTMLElement} Elemento pronto para receber filhos.
 */
function criarElemento(tag, classe = '', texto = '') {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
}

/**
 * Cria uma mensagem acessível para erros ou orientações da tela atual.
 *
 * @param {string} mensagem - Texto da mensagem.
 * @param {'erro'|'sucesso'|'informacao'} tipo - Aparência e semântica da mensagem.
 * @returns {HTMLElement} Região que anuncia a mensagem ao leitor de tela.
 */
export function criarMensagem(mensagem, tipo = 'informacao') {
  const mensagemTela = criarElemento('p', `guia-mensagem guia-mensagem-${tipo}`, mensagem);
  mensagemTela.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  return mensagemTela;
}

/**
 * Cria uma caixa de conferência com estado inicial local, sem persistir seleção.
 *
 * @param {string} texto - Descrição da peça, ferramenta ou verificação.
 * @param {string} identificador - Identificador único do controle na tela.
 * @param {boolean} [marcado=false] - Estado visual inicial da caixa.
 * @param {boolean} [obrigatorio=false] - Indica checklist de etapa crítica.
 * @param {string} [icone] - Classe Bootstrap Icons opcional para representar o item.
 * @param {boolean} [desabilitado=false] - Impede alteração de uma verificação concluída.
 * @returns {{ elemento: HTMLElement, entrada: HTMLInputElement }} Linha e controle da conferência.
 */
function criarItemChecklist(
  texto,
  identificador,
  marcado = false,
  obrigatorio = false,
  icone = '',
  desabilitado = false,
) {
  const classesLinha = ['guia-item-check', marcado && 'marcado', desabilitado && 'somente-leitura']
    .filter(Boolean)
    .join(' ');
  const linha = criarElemento('label', classesLinha);
  const entrada = document.createElement('input');
  entrada.className = 'guia-checkbox';
  entrada.type = 'checkbox';
  entrada.id = identificador;
  entrada.checked = marcado;
  entrada.disabled = desabilitado;

  const descricao = criarElemento('span', 'guia-item-texto', texto);
  linha.append(entrada);
  if (icone) {
    const representacao = criarElemento('span', 'guia-item-icone');
    representacao.setAttribute('aria-hidden', 'true');
    const desenho = criarElemento('i', `bi ${icone}`);
    representacao.append(desenho);
    linha.append(representacao);
  }
  linha.append(descricao);

  if (obrigatorio) {
    linha.append(criarElemento('span', 'guia-selo-obrigatorio', 'Obrigatório'));
  }

  entrada.addEventListener('change', () => {
    linha.classList.toggle('marcado', entrada.checked);
    linha.classList.remove('pendente');
  });

  return { elemento: linha, entrada };
}

/**
 * Monta uma seção de itens conferíveis para a tela inicial ou de conclusão.
 *
 * @param {string} titulo - Título da seção.
 * @param {string[]} itens - Textos fornecidos pelo guia.
 * @param {string} prefixo - Prefixo que torna únicos os identificadores dos controles.
 * @param {boolean} [marcarObrigatorios=false] - Marca os itens como obrigatórios visualmente.
 * @param {'peca'|'ferramenta'|'nenhum'} [categoriaIcone='nenhum'] - Grupo que define os ícones disponíveis.
 * @param {boolean} [desabilitado=false] - Impede alterações quando a montagem já foi concluída.
 * @returns {HTMLElement} Seção com os itens ou mensagem para lista vazia.
 */
function criarSecaoChecklist(
  titulo,
  itens,
  prefixo,
  marcarObrigatorios = false,
  categoriaIcone = 'nenhum',
  desabilitado = false,
  itensMarcados = [],
) {
  const secao = criarElemento('section', 'guia-secao-checklist');
  secao.append(criarElemento('h2', 'guia-titulo-secao', titulo));

  if (!itens.length) {
    secao.append(criarElemento('p', 'guia-texto-suave', 'Nenhum item informado pelo guia.'));
    return secao;
  }

  const lista = criarElemento('div', 'guia-lista-checklist');
  itens.forEach((texto, indice) => {
    const item = criarItemChecklist(
      texto,
      `${prefixo}-${indice + 1}`,
      itensMarcados.includes(indice + 1),
      marcarObrigatorios,
      obterIconeDoItem(texto, categoriaIcone),
      desabilitado,
    );
    lista.append(item.elemento);
  });
  secao.append(lista);
  return secao;
}

/**
 * Escolhe um Bootstrap Icon adequado ao texto e à categoria do item.
 *
 * A lista de opções fica centralizada em ICONES_PREDEFINIDOS, permitindo incluir
 * novas palavras sem alterar a montagem dos checklists ou o fluxo de instalação.
 *
 * @param {string} textoItem - Nome da peça ou ferramenta recebido do guia.
 * @param {'peca'|'ferramenta'|'nenhum'} categoria - Categoria visual do item.
 * @returns {string} Classe Bootstrap Icons ou string vazia quando não aplicável.
 */
function obterIconeDoItem(textoItem, categoria) {
  const opcoesCategoria = ICONES_PREDEFINIDOS[categoria];
  if (!opcoesCategoria) return '';

  const textoNormalizado = String(textoItem || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const palavrasDoItem = new Set(textoNormalizado.split(/[^a-z0-9]+/).filter(Boolean));
  const opcaoCorrespondente = opcoesCategoria.find(({ termos }) =>
    termos.some((termo) => palavrasDoItem.has(termo)));

  if (opcaoCorrespondente) return opcaoCorrespondente.classe;
  return categoria === 'peca' ? 'bi-box-seam' : 'bi-tools';
}

/**
 * Monta o cabeçalho visual compartilhado, inspirado nas referências de design.
 *
 * @returns {HTMLElement} Cabeçalho com marca e identificação do módulo.
 */
function criarCabecalho() {
  const estruturaCabecalho = criarElemento('div', 'guia-cabecalho-estrutura');
  const cabecalho = criarElemento('header', 'guia-cabecalho-app');
  const marca = criarElemento('img', 'guia-logo');
  marca.src = '/img/LogoMBR.png';
  marca.alt = 'MBR Shield';
  marca.addEventListener('error', () => marca.remove(), { once: true });

  const identificacao = criarElemento('div', 'guia-identificacao');
  identificacao.append(
    criarElemento('strong', '', 'Guia de Montagem'),
    criarElemento('span', '', 'Ecocaixas Pré-moldados Ltda'),
    criarElemento('span', '', 'Artefatos de concreto pré-fabricados'),
  );
  const grupoMarca = criarElemento('div', 'guia-marca-cabecalho');
  grupoMarca.append(marca, identificacao);

  const contato = document.createElement('a');
  contato.className = 'guia-contato-cabecalho';
  contato.href = 'https://wa.me/5531988953637';
  contato.target = '_blank';
  contato.rel = 'noopener noreferrer';
  contato.textContent = 'Contato';
  const grupoAcoes = criarElemento('div', 'guia-acoes-cabecalho');
  grupoAcoes.append(criarElemento('span', 'guia-lema-cabecalho', 'Nossos rios agradecem'), contato);
  cabecalho.append(grupoMarca, grupoAcoes);

  const faixaContexto = criarElemento('div', 'guia-faixa-contexto');
  faixaContexto.append(criarElemento('span', 'guia-status-icone', '✓'), criarElemento('span', '', 'Etapas e progresso acompanhados pelo servidor'));
  estruturaCabecalho.append(cabecalho, faixaContexto);
  return estruturaCabecalho;
}

/**
 * Cria uma imagem do produto ou da etapa com alternativa legível quando ausente.
 *
 * @param {string|null|undefined} nomeArquivo - Nome recebido do servidor.
 * @param {string} textoAlternativo - Texto alternativo da imagem.
 * @param {string} classe - Classe visual do elemento.
 * @returns {HTMLElement} Imagem ou placeholder.
 */
function criarImagemOuPlaceholder(nomeArquivo, textoAlternativo, classe) {
  if (!nomeArquivo) {
    return criarElemento('div', `${classe} guia-imagem-placeholder`, 'Imagem não disponível');
  }

  const imagem = document.createElement('img');
  imagem.className = classe;
  imagem.src = `/uploads/imagens/${encodeURIComponent(nomeArquivo)}`;
  imagem.alt = textoAlternativo;
  imagem.loading = 'lazy';
  imagem.addEventListener('error', () => {
    const placeholder = criarElemento('div', `${classe} guia-imagem-placeholder`, 'Imagem não disponível');
    imagem.replaceWith(placeholder);
  }, { once: true });
  return imagem;
}

/**
 * Exibe um dado do produto como cartão de resumo, indicando quando o guia não o informou.
 *
 * @param {HTMLElement} lista - Lista de resumo que receberá o cartão.
 * @param {string} rotulo - Nome do dado.
 * @param {string|number|null|undefined} valor - Valor do guia.
 * @param {string} [sufixo=''] - Unidade opcional.
 * @returns {void}
 */
function adicionarResumo(lista, rotulo, valor, sufixo = '') {
  const cartao = criarElemento('div', 'guia-resumo-cartao');
  const valorExibido = valor === null || valor === undefined || valor === ''
    ? 'Não informado'
    : `${valor}${sufixo}`;
  cartao.append(
    criarElemento('dt', '', rotulo),
    criarElemento('dd', '', valorExibido),
  );
  lista.append(cartao);
}

/**
 * Cria o rodapé de ações com botões acessíveis e resistentes a envios duplicados.
 *
 * @param {Array<{texto: string, classe: string, aoClicar: Function, desabilitado?: boolean}>} acoes - Ações disponíveis.
 * @returns {HTMLElement} Rodapé fixável com os botões.
 */
function criarBarraAcoes(acoes) {
  const barra = criarElemento('div', 'guia-barra-acoes');
  acoes.forEach(({ texto, classe, aoClicar, desabilitado = false }) => {
    const botao = criarElemento('button', classe, texto);
    botao.type = 'button';
    botao.disabled = desabilitado;
    botao.addEventListener('click', async (evento) => {
      botao.disabled = true;
      try {
        await aoClicar(evento);
      } finally {
        if (botao.isConnected) botao.disabled = false;
      }
    });
    barra.append(botao);
  });
  return barra;
}

/**
 * Mostra o mapa de etapas do protótipo desktop sem permitir pular a ordem do servidor.
 *
 * @param {Object[]} etapas - Etapas recebidas junto ao guia.
 * @param {number} etapaAtual - Etapa que o servidor espera confirmar agora.
 * @param {number[]} etapasConfirmadas - Ordens já confirmadas no servidor.
 * @returns {HTMLElement} Navegação somente informativa para desktop.
 */
function criarMapaEtapas(etapas, etapaAtual, etapasConfirmadas) {
  const mapa = criarElemento('aside', 'guia-mapa-etapas');
  mapa.append(criarElemento('h2', '', 'Mapa de etapas'));
  const lista = criarElemento('ol', 'guia-lista-mapa-etapas');

  etapas.forEach((etapa, indice) => {
    const ordem = Number(etapa.ordem) || indice + 1;
    const confirmada = etapasConfirmadas.includes(ordem);
    const atual = ordem === etapaAtual;
    const linha = criarElemento('li', `guia-etapa-mapa-item${confirmada ? ' concluida' : ''}${atual ? ' atual' : ''}`);
    if (atual) linha.setAttribute('aria-current', 'step');

    const marcador = criarElemento('span', 'guia-etapa-mapa-marcador', confirmada ? '✓' : String(ordem));
    const texto = criarElemento('span', 'guia-etapa-mapa-titulo', etapa.titulo || `Etapa ${ordem}`);
    linha.append(marcador, texto);
    lista.append(linha);
  });

  mapa.append(lista);
  return mapa;
}

/**
 * Desenha a tela inicial com dados do produto e conferência visual dos materiais.
 * As seleções existem somente enquanto esta tela estiver montada.
 *
 * @param {Object} opcoes - Dados necessários para montar a tela.
 * @param {HTMLElement} opcoes.container - Raiz da rota da SPA.
 * @param {Object} opcoes.guia - Resposta de GET /api/guias/:slug.
 * @param {Function} opcoes.aoIniciar - Ação que cria a instalação no servidor.
 * @param {Function|null} [opcoes.aoContinuar] - Abre o estado carregado para uma instalação existente.
 * @param {number} [opcoes.etapaAtualSalva] - Etapa atual devolvida pelo servidor na retomada.
 * @param {string} [opcoes.mensagemErro] - Falha ao iniciar, se houver.
 * @param {string} [opcoes.mensagemInformativa] - Aviso não bloqueante, se houver.
 * @returns {void}
 */
export function renderizarTelaInicial({
  container,
  guia,
  aoIniciar,
  aoContinuar = null,
  etapaAtualSalva = null,
  mensagemErro = '',
  mensagemInformativa = '',
}) {
  const produto = guia.produto || {};
  const tela = criarElemento('div', 'guia-app');
  tela.append(criarCabecalho());

  const conteudo = criarElemento('section', 'guia-conteudo');
  const apresentacao = criarElemento('section', 'guia-apresentacao');
  apresentacao.append(
    criarElemento('p', 'guia-etiqueta', 'GUIA DE MONTAGEM'),
    criarElemento('h1', 'guia-titulo-principal', produto.nome || 'Montagem do produto'),
  );
  apresentacao.append(criarImagemOuPlaceholder(produto.imagem, `Produto ${produto.nome || ''}`, 'guia-imagem-produto'));

  const resumo = criarElemento('dl', 'guia-resumo-produto');
  adicionarResumo(resumo, 'NORMA', produto.norma);
  adicionarResumo(resumo, 'TEMPO ESTIMADO', produto.tempoEstimadoMin, ' min');
  adicionarResumo(resumo, 'PESO', produto.pesoKg, ' kg');
  apresentacao.append(resumo);
  conteudo.append(apresentacao);

  conteudo.append(
    criarElemento('h2', 'guia-titulo-preparacao', 'Antes de começar'),
    criarElemento('p', 'guia-texto-introdutorio', 'Confira os itens necessários antes de iniciar a montagem.'),
    criarSecaoChecklist('Peças', Array.isArray(guia.pecas) ? guia.pecas : [], 'guia-peca', false, 'peca'),
    criarSecaoChecklist('Ferramentas e materiais', Array.isArray(guia.ferramentas) ? guia.ferramentas : [], 'guia-ferramenta', false, 'ferramenta'),
  );
  if (aoContinuar) {
    conteudo.append(criarElemento('p', 'guia-retomada-resumo', `Encontramos sua montagem. Próxima etapa: ${etapaAtualSalva || 1}.`));
  }
  if (mensagemInformativa) conteudo.append(criarMensagem(mensagemInformativa, 'informacao'));
  if (mensagemErro) conteudo.append(criarMensagem(mensagemErro, 'erro'));

  const acaoDisponivel = aoContinuar
    ? {
      texto: 'Continuar de onde parei',
      classe: 'guia-botao guia-botao-principal',
      aoClicar: aoContinuar,
    }
    : {
      texto: 'Iniciar montagem',
      classe: 'guia-botao guia-botao-principal',
      aoClicar: aoIniciar,
    };
  const acoes = criarBarraAcoes([acaoDisponivel]);
  tela.append(conteudo, acoes);
  container.replaceChildren(tela);
}

/**
 * Desenha a tela de uma etapa e mantém as caixas marcadas acessíveis ao envio.
 *
 * @param {Object} opcoes - Dados necessários para montar a etapa.
 * @param {HTMLElement} opcoes.container - Raiz da rota da SPA.
 * @param {Object} opcoes.etapa - Etapa correspondente a etapaAtual do servidor.
 * @param {number} opcoes.numeroEtapa - Número atual da etapa.
 * @param {number} opcoes.totalEtapas - Quantidade total de etapas do guia.
 * @param {Function} opcoes.aoConfirmar - Callback de confirmação do servidor.
 * @param {string} [opcoes.mensagemErro] - Erro retornado pelo servidor, se houver.
 * @param {number[]} [opcoes.itensMarcados] - Ordens que permanecem marcadas após recusa.
 * @param {string} [opcoes.mensagemInformativa] - Aviso não bloqueante para a tela.
 * @param {Object[]} [opcoes.etapas] - Etapas do guia para desenhar o mapa desktop.
 * @param {number[]} [opcoes.etapasConfirmadas] - Etapas já confirmadas no servidor.
 * @returns {void}
 */
export function renderizarTelaEtapa({
  container,
  etapa,
  numeroEtapa,
  totalEtapas,
  aoConfirmar,
  mensagemErro = '',
  itensMarcados = [],
  mensagemInformativa = '',
  etapas = [],
  etapasConfirmadas = [],
}) {
  const tela = criarElemento('div', 'guia-app');
  tela.append(criarCabecalho());

  const conteudo = criarElemento('section', 'guia-conteudo guia-conteudo-etapa');
  const progresso = criarElemento('div', 'guia-progresso');
  const trilha = criarElemento('div', 'guia-progresso-trilha');
  const percentual = totalEtapas ? (numeroEtapa / totalEtapas) * 100 : 0;
  trilha.setAttribute('aria-label', `Etapa ${numeroEtapa} de ${totalEtapas}`);
  trilha.setAttribute('role', 'progressbar');
  trilha.setAttribute('aria-valuemin', '1');
  trilha.setAttribute('aria-valuemax', String(totalEtapas));
  trilha.setAttribute('aria-valuenow', String(numeroEtapa));
  const preenchimento = criarElemento('span', 'guia-progresso-preenchimento');
  preenchimento.style.width = `${Math.min(percentual, 100)}%`;
  trilha.append(preenchimento);
  progresso.append(
    criarElemento('span', 'guia-etiqueta', `ETAPA ${numeroEtapa} DE ${totalEtapas}`),
    criarElemento('span', 'guia-progresso-contagem', `${numeroEtapa - 1} de ${totalEtapas} concluídas`),
    trilha,
  );
  conteudo.append(progresso);

  const titulo = criarElemento('h1', 'guia-titulo-principal', etapa.titulo || `Etapa ${numeroEtapa}`);
  const selo = criarElemento('span', etapa.critica ? 'guia-selo guia-selo-critica' : 'guia-selo guia-selo-recomendada', etapa.critica ? 'Etapa crítica' : 'Etapa recomendada');
  const cabecalhoEtapa = criarElemento('div', 'guia-titulo-etapa');
  cabecalhoEtapa.append(titulo, selo);
  conteudo.append(cabecalhoEtapa);

  const detalhesEtapa = criarElemento('div', 'guia-detalhes-etapa');
  const ilustracao = criarElemento('section', 'guia-ilustracao-etapa');
  ilustracao.append(criarImagemOuPlaceholder(etapa.imagem, `Ilustração da etapa ${numeroEtapa}`, 'guia-imagem-etapa'));
  if (etapa.texto) {
    ilustracao.append(criarElemento('p', 'guia-texto-etapa', etapa.texto));
  }

  const painelChecklist = criarElemento('section', 'guia-painel-checklist-etapa');
  if (etapa.alerta) {
    const alerta = criarElemento('aside', 'guia-alerta-etapa');
    alerta.setAttribute('role', 'note');
    alerta.append(criarElemento('strong', '', 'Atenção'), criarElemento('p', '', etapa.alerta));
    painelChecklist.append(alerta);
  }

  const checklist = Array.isArray(etapa.checklist) ? etapa.checklist : [];
  painelChecklist.append(criarElemento('h2', 'guia-titulo-secao', 'Checklist da etapa'));
  if (!checklist.length) {
    painelChecklist.append(criarElemento('p', 'guia-texto-suave', 'Esta etapa não possui itens de checklist.'));
  }

  const itensChecklist = [];
  checklist.forEach((item, indice) => {
    const itemOrdem = Number(item.ordem) || indice + 1;
    const controle = criarItemChecklist(
      item.texto || '',
      `guia-etapa-${numeroEtapa}-item-${itemOrdem}`,
      itensMarcados.includes(itemOrdem),
      Boolean(etapa.critica),
    );
    itensChecklist.push({ ordem: itemOrdem, entrada: controle.entrada, elemento: controle.elemento });
    painelChecklist.append(controle.elemento);
  });

  if (mensagemErro) {
    const aviso = criarMensagem(mensagemErro, 'erro');
    painelChecklist.append(aviso);
    if (etapa.critica) {
      // Destaca as caixas não marcadas após a recusa do servidor, mantendo o envio sob autoridade dele.
      itensChecklist.filter(({ entrada }) => !entrada.checked).forEach(({ elemento }) => elemento.classList.add('pendente'));
    }
  }
  if (mensagemInformativa) painelChecklist.append(criarMensagem(mensagemInformativa, 'informacao'));

  detalhesEtapa.append(ilustracao, painelChecklist);
  conteudo.append(detalhesEtapa);

  const acoes = criarBarraAcoes([
    {
      texto: 'Confirmar etapa',
      classe: 'guia-botao guia-botao-principal',
      aoClicar: () => aoConfirmar(itensChecklist
        .filter(({ entrada }) => entrada.checked)
        .map(({ ordem }) => ordem)),
    },
  ]);
  const colunaEtapa = criarElemento('div', 'guia-coluna-etapa');
  colunaEtapa.append(conteudo, acoes);
  const layoutEtapa = criarElemento('div', 'guia-layout-etapa');
  layoutEtapa.append(criarMapaEtapas(etapas, numeroEtapa, etapasConfirmadas), colunaEtapa);
  tela.append(layoutEtapa);
  container.replaceChildren(tela);
}

/**
 * Desenha as verificações finais e o resumo montado a partir do guia carregado.
 *
 * @param {Object} opcoes - Dados necessários para a tela de conclusão.
 * @param {HTMLElement} opcoes.container - Raiz da rota da SPA.
 * @param {Object} opcoes.guia - Guia que fornece checklist final e resumo.
 * @param {Function} opcoes.aoConcluir - Ação que registra a conclusão no servidor.
 * @param {Function} [opcoes.aoRecomecar] - Ação para iniciar uma nova instalação.
 * @param {boolean} [opcoes.concluida=false] - Indica conclusão já registrada no servidor.
 * @param {string} [opcoes.mensagemErro] - Erro retornado pelo servidor, se houver.
 * @param {number[]} [opcoes.itensVerificacaoMarcados] - Seleções preservadas ao concluir.
 * @returns {void}
 */
export function renderizarTelaConclusao({
  container,
  guia,
  aoConcluir,
  aoRecomecar,
  concluida = false,
  mensagemErro = '',
  itensVerificacaoMarcados = [],
}) {
  const tela = criarElemento('div', 'guia-app');
  tela.append(criarCabecalho());

  const conteudo = criarElemento('section', 'guia-conteudo guia-conclusao');
  conteudo.append(
    criarElemento('span', 'guia-icone-conclusao', '✓'),
    criarElemento('p', 'guia-etiqueta', concluida ? 'MONTAGEM CONCLUÍDA' : 'ETAPA FINAL'),
    criarElemento('h1', 'guia-titulo-principal', concluida ? 'Instalação concluída!' : 'Verificações finais'),
    criarElemento('p', 'guia-texto-introdutorio', concluida
      ? 'O servidor confirmou a conclusão da instalação.'
      : 'Revise os itens finais antes de registrar a conclusão.'),
  );

  const ultimaEtapa = guia.etapas?.at(-1);
  const secaoVerificacoes = criarSecaoChecklist(
    'Verificações finais',
    (ultimaEtapa?.checklist || []).map((item) => item.texto || ''),
    'guia-verificacao-final',
    false,
    'nenhum',
    concluida,
    itensVerificacaoMarcados,
  );
  conteudo.append(secaoVerificacoes);

  const resumo = criarElemento('section', 'guia-resumo-etapas');
  resumo.append(criarElemento('h2', 'guia-titulo-secao', 'Etapas da montagem'));
  const listaEtapas = criarElemento('ol', 'guia-lista-resumo');
  (guia.etapas || []).forEach((etapa, indice) => {
    const ordem = Number(etapa.ordem) || indice + 1;
    listaEtapas.append(criarElemento('li', '', `${ordem}. ${etapa.titulo || `Etapa ${ordem}`}`));
  });
  resumo.append(listaEtapas);
  conteudo.append(resumo);

  if (concluida && typeof aoRecomecar === 'function') {
    const linkRecomecar = criarElemento('a', 'guia-link-recomecar', 'Recomeçar montagem');
    linkRecomecar.href = window.location.pathname;
    linkRecomecar.addEventListener('click', (evento) => {
      evento.preventDefault();
      aoRecomecar();
    });
    conteudo.append(linkRecomecar);
  }

  if (mensagemErro) conteudo.append(criarMensagem(mensagemErro, 'erro'));

  const acoes = concluida
    ? null
    : criarBarraAcoes([{
      texto: 'Concluir instalação',
      classe: 'guia-botao guia-botao-principal',
      aoClicar: () => {
        const entradas = Array.from(secaoVerificacoes.querySelectorAll('.guia-checkbox'));
        const ordensMarcadas = entradas.flatMap((entrada, indice) => entrada.checked ? [indice + 1] : []);
        aoConcluir(ordensMarcadas);
      },
    }]);
  if (acoes) tela.append(conteudo, acoes);
  else tela.append(conteudo);
  container.replaceChildren(tela);
}
