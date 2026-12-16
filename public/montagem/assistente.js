import { api } from '../js/api.js';

const LIMITE_PERGUNTA = 300;
const ORIGENS_RESPOSTA = {
  PADRAO: 'Pergunta sugerida',
  FAQ: 'Perguntas frequentes',
  IA: 'Assistente virtual',
  ENCAMINHADA: 'Encaminhada ao suporte',
};
const PALAVRAS_IGNORADAS = new Set([
  'a', 'as', 'ao', 'aos', 'com', 'como', 'da', 'das', 'de', 'do', 'dos', 'e', 'em',
  'essa', 'esse', 'esta', 'este', 'eu', 'o', 'os', 'para', 'por', 'que', 'qual',
  'quais', 'me', 'minha', 'meu', 'na', 'nas', 'no', 'nos', 'sobre', 'um', 'uma',
]);

/**
 * Cria o ponto de entrada e o painel de ajuda do guia de montagem.
 * A instância mantém o diálogo em memória e não altera o estado da instalação.
 * @param {Object} opcoes - Dependências do assistente.
 * @param {HTMLElement} opcoes.container - Raiz da rota atual do guia.
 * @param {Function} opcoes.obterContexto - Retorna o guia e a instalação atuais.
 * @returns {{ renderizar: Function, desmontar: Function }} Controlador do painel.
 */
export function criarAssistente({ container, obterContexto } = {}) {
  const estado = {
    aberto: false,
    tela: 'ajuda',
    mensagens: [],
    enviando: false,
    ativo: true,
    sequenciaEnvio: 0,
  };
  let dialogoAtual = null;
  let botaoAcionador = null;

  /**
   * Anexa o acesso à ajuda à faixa do guia e mantém o diálogo atualizado.
   * @returns {void}
   */
  function renderizar() {
    if (!estado.ativo) return;
    const aplicativo = container?.querySelector('.guia-app');
    const faixa = aplicativo?.querySelector('.guia-faixa-contexto');
    if (!aplicativo || !faixa) return;

    botaoAcionador = faixa.querySelector('[data-assistente-abrir]') || criarBotaoAjuda();
    if (!botaoAcionador.isConnected) faixa.append(botaoAcionador);

    if (!dialogoAtual?.isConnected || dialogoAtual.closest('.guia-app') !== aplicativo) {
      dialogoAtual = criarDialogo(aplicativo);
    }
    desenharDialogo(dialogoAtual);
    if (estado.aberto && !dialogoAtual.open) dialogoAtual.showModal();
  }

  /**
   * Encerra o diálogo e invalida respostas de chamadas que ainda estejam pendentes.
   * @returns {void}
   */
  function desmontar() {
    estado.ativo = false;
    estado.aberto = false;
    estado.sequenciaEnvio += 1;
    if (dialogoAtual?.open) dialogoAtual.close();
    dialogoAtual?.remove();
    botaoAcionador?.remove();
    dialogoAtual = null;
    botaoAcionador = null;
  }

  /**
   * Cria o botão que abre as opções de ajuda.
   * @returns {HTMLButtonElement} Botão de ajuda acessível.
   */
  function criarBotaoAjuda() {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'assistente-botao-ajuda';
    botao.dataset.assistenteAbrir = 'true';
    botao.setAttribute('aria-haspopup', 'dialog');
    botao.append(criarIcone('bi-life-preserver'), document.createTextNode('Preciso de ajuda'));
    botao.addEventListener('click', () => {
      estado.tela = 'ajuda';
      estado.aberto = true;
      renderizar();
      dialogoAtual?.querySelector('.assistente-cartao-principal button')?.focus();
    });
    return botao;
  }

  /**
   * Cria o elemento de diálogo e registra o fechamento por teclado e pelo botão.
   * @param {HTMLElement} aplicativo - Raiz atual da tela do guia.
   * @returns {HTMLDialogElement} Diálogo do assistente.
   */
  function criarDialogo(aplicativo) {
    const dialogo = document.createElement('dialog');
    dialogo.className = 'assistente-dialogo';
    dialogo.setAttribute('aria-labelledby', 'assistente-titulo');
    dialogo.addEventListener('close', () => {
      estado.aberto = false;
      if (estado.ativo && botaoAcionador?.isConnected) botaoAcionador.focus();
    });
    aplicativo.append(dialogo);
    return dialogo;
  }

  /**
   * Atualiza o conteúdo do diálogo para a tela de ajuda ou para a conversa.
   * @param {HTMLDialogElement} dialogo - Diálogo visível do assistente.
   * @returns {void}
   */
  function desenharDialogo(dialogo) {
    const contexto = obterContexto?.() || {};
    const painel = criarElemento('section', 'assistente-painel');
    const titulo = estado.tela === 'chat' ? 'Assistente Virtual' : 'Preciso de ajuda';
    painel.append(criarCabecalhoPainel(titulo, dialogo));
    if (estado.tela === 'chat') {
      painel.append(criarTelaChat(contexto));
    } else {
      painel.append(criarTelaAjuda(contexto));
    }
    dialogo.replaceChildren(painel);
  }

  /**
   * Monta o cabeçalho do painel, com contexto e controle de fechamento.
   * @param {string} titulo - Nome da tela atual.
   * @param {HTMLDialogElement} dialogo - Diálogo que contém o painel.
   * @returns {HTMLElement} Cabeçalho do painel.
   */
  function criarCabecalhoPainel(titulo, dialogo) {
    const cabecalho = criarElemento('header', 'assistente-cabecalho');
    const identificacao = criarElemento('div', 'assistente-cabecalho-identificacao');
    const tituloPainel = criarElemento('strong', '', titulo);
    tituloPainel.id = 'assistente-titulo';
    identificacao.append(
      criarIcone('bi-life-preserver'),
      criarElemento('div', '', ''),
    );
    identificacao.lastElementChild.append(
      tituloPainel,
      criarElemento('span', '', 'Ecocaixas · Guia de montagem'),
    );

    const fechar = document.createElement('button');
    fechar.className = 'assistente-fechar';
    fechar.type = 'button';
    fechar.setAttribute('aria-label', 'Fechar ajuda');
    fechar.append(criarIcone('bi-x-lg'));
    fechar.addEventListener('click', () => dialogo.close());
    cabecalho.append(identificacao, fechar);

    if (estado.tela === 'chat') {
      const contexto = obterContexto?.() || {};
      const detalhe = contexto.etapa
        ? `Etapa ${contexto.etapa.ordem}: ${contexto.etapa.titulo || 'Montagem'}`
        : contexto.guia?.produto?.nome || 'Preparação da montagem';
      cabecalho.append(criarElemento('p', 'assistente-contexto', detalhe));
    }
    return cabecalho;
  }

  /**
   * Monta as opções de atendimento conforme o design do painel de ajuda.
   * @param {Object} contexto - Guia e instalação atuais.
   * @returns {HTMLElement} Conteúdo com cartões de atendimento.
   */
  function criarTelaAjuda(contexto) {
    const conteudo = criarElemento('div', 'assistente-ajuda-conteudo');
    const produto = contexto.guia?.produto?.nome || 'seu produto';
    conteudo.append(
      criarElemento('p', 'assistente-introducao', `Escolha como podemos ajudar na montagem de ${produto}.`),
      criarCartaoAssistente(),
      criarCartaoContato('bi-whatsapp', 'Suporte técnico', 'Fale com a equipe pelo contato oficial do guia.'),
      criarCartaoContato('bi-building', 'Fábrica Ecocaixas', 'Solicite direcionamento pelo canal oficial de contato.'),
      criarElemento('p', 'assistente-nota-ajuda', 'O assistente responde com base nas informações disponíveis neste guia.'),
    );
    return conteudo;
  }

  /**
   * Cria o cartão destacado que leva à conversa com o assistente.
   * @returns {HTMLElement} Cartão interativo do assistente.
   */
  function criarCartaoAssistente() {
    const cartao = criarElemento('article', 'assistente-cartao assistente-cartao-principal');
    cartao.append(criarIcone('bi-chat-dots'));
    const texto = criarElemento('div', 'assistente-cartao-texto');
    texto.append(
      criarElemento('strong', '', 'Assistente Virtual'),
      criarElemento('span', '', 'Tire dúvidas sobre a etapa atual e o conteúdo do guia.'),
    );
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.append(document.createTextNode('Conversar agora'), criarIcone('bi-arrow-right'));
    botao.addEventListener('click', () => {
      estado.tela = 'chat';
      if (!estado.mensagens.length) {
        estado.mensagens.push({
          papel: 'assistente',
          texto: textoBoasVindas(obterContexto?.() || {}),
          origem: 'Guia de montagem',
        });
      }
      renderizar();
      dialogoAtual?.querySelector('.assistente-campo-pergunta')?.focus();
    });
    cartao.append(texto, botao);
    return cartao;
  }

  /**
   * Cria um cartão de contato usando exclusivamente o link já presente no guia.
   * @param {string} icone - Classe Bootstrap Icons.
   * @param {string} titulo - Nome do canal de contato.
   * @param {string} descricao - Explicação breve do canal.
   * @returns {HTMLElement} Cartão de contato externo ou informativo.
   */
  function criarCartaoContato(icone, titulo, descricao) {
    const cartao = criarElemento('article', 'assistente-cartao');
    cartao.append(criarIcone(icone));
    const texto = criarElemento('div', 'assistente-cartao-texto');
    texto.append(criarElemento('strong', '', titulo), criarElemento('span', '', descricao));
    const linkContato = criarLinkContato('Abrir contato oficial', obterContexto?.() || {});
    cartao.append(texto);
    if (linkContato) cartao.append(linkContato);
    return cartao;
  }

  /**
   * Monta o histórico, as sugestões, o aviso de privacidade e o campo de pergunta.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {HTMLElement} Interface completa da conversa.
   */
  function criarTelaChat(contexto) {
    const conteudo = criarElemento('div', 'assistente-chat');
    const historico = criarElemento('div', 'assistente-historico');
    historico.setAttribute('role', 'log');
    historico.setAttribute('aria-live', 'polite');
    historico.setAttribute('aria-relevant', 'additions');
    estado.mensagens.forEach((mensagem) => historico.append(criarMensagem(mensagem, contexto)));
    if (estado.enviando) {
      const carregando = criarElemento('p', 'assistente-digitando', 'Consultando as informações…');
      carregando.setAttribute('role', 'status');
      historico.append(carregando);
    }

    const sugestoes = criarSugestoes(contexto);
    const compositor = criarCompositor(contexto);
    conteudo.append(historico, sugestoes, compositor);
    return conteudo;
  }

  /**
   * Constrói uma mensagem segura e uma origem informativa para a conversa.
   * @param {Object} mensagem - Conteúdo e metadados da mensagem.
   * @param {Object} contexto - Guia atual, usado apenas para contato contextual.
   * @returns {HTMLElement} Balão de conversa.
   */
  function criarMensagem(mensagem, contexto) {
    const grupo = criarElemento('article', `assistente-mensagem assistente-mensagem-${mensagem.papel}`);
    const nome = mensagem.papel === 'usuario' ? 'Você' : 'Assistente';
    grupo.setAttribute('aria-label', nome);
    grupo.append(criarElemento('p', 'assistente-balao', mensagem.texto));
    if (mensagem.origem) grupo.append(criarElemento('span', 'assistente-origem', mensagem.origem));
    if (mensagem.encaminhada || mensagem.precisaDeContato) {
      const aviso = criarElemento('aside', 'assistente-aviso-encaminhamento');
      aviso.setAttribute('role', 'note');
      aviso.append(
        criarIcone('bi-exclamation-triangle'),
        criarElemento('span', '', mensagem.encaminhada
          ? 'Não encontrei uma resposta confiável no guia. Você pode falar com o suporte.'
          : 'Não encontrei essa informação no conteúdo do guia.'),
      );
      const link = criarLinkContato('Falar com o suporte', contexto);
      if (link) aviso.append(link);
      grupo.append(aviso);
    }
    return grupo;
  }

  /**
   * Cria sugestões relacionadas à etapa atual ou às informações do produto.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {HTMLElement} Faixa rolável de perguntas sugeridas.
   */
  function criarSugestoes(contexto) {
    const faixa = criarElemento('div', 'assistente-sugestoes');
    faixa.setAttribute('aria-label', 'Perguntas sugeridas');
    perguntasSugeridas(contexto).forEach((item) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'assistente-sugestao';
      botao.textContent = item.pergunta;
      botao.disabled = estado.enviando;
      botao.addEventListener('click', () => enviarPergunta(item.pergunta, item.faqId));
      faixa.append(botao);
    });
    return faixa;
  }

  /**
   * Cria o formulário com limite, contador e orientação para não enviar dados pessoais.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {HTMLFormElement} Formulário de envio da pergunta.
   */
  function criarCompositor(contexto) {
    const area = criarElemento('div', 'assistente-compositor');
    const formulario = document.createElement('form');
    formulario.className = 'assistente-formulario';
    const campo = document.createElement('textarea');
    campo.className = 'assistente-campo-pergunta';
    campo.name = 'pergunta';
    campo.rows = 2;
    campo.maxLength = LIMITE_PERGUNTA;
    campo.placeholder = 'Digite sua dúvida sobre a montagem…';
    campo.setAttribute('aria-label', 'Sua pergunta');
    campo.disabled = estado.enviando;

    const contador = criarElemento('span', 'assistente-contador', `0/${LIMITE_PERGUNTA}`);
    contador.setAttribute('aria-live', 'polite');
    campo.addEventListener('input', () => {
      contador.textContent = `${campo.value.length}/${LIMITE_PERGUNTA}`;
    });

    const enviar = document.createElement('button');
    enviar.type = 'submit';
    enviar.className = 'assistente-enviar';
    enviar.setAttribute('aria-label', 'Enviar pergunta');
    enviar.disabled = estado.enviando;
    enviar.append(criarIcone('bi-send-fill'));
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      enviarPergunta(campo.value, null);
    });
    formulario.append(campo, contador, enviar);

    const privacidade = criarElemento('p', 'assistente-privacidade', 'Não compartilhe dados pessoais ou informações confidenciais.');
    area.append(formulario, privacidade);
    return area;
  }

  /**
   * Envia a pergunta ao contrato atual ou responde com os dados públicos do guia.
   * @param {string} perguntaInformada - Texto digitado ou selecionado.
   * @param {number|null} faqId - Identificador real da pergunta sugerida, se houver.
   * @returns {Promise<void>} Conclusão do processamento da pergunta.
   */
  async function enviarPergunta(perguntaInformada, faqId) {
    const pergunta = String(perguntaInformada || '').trim().slice(0, LIMITE_PERGUNTA);
    if (!pergunta || estado.enviando || !estado.ativo) return;

    const contexto = obterContexto?.() || {};
    const produtoId = obterProdutoId(contexto.guia);
    const sequencia = ++estado.sequenciaEnvio;
    estado.mensagens.push({ papel: 'usuario', texto: pergunta });
    estado.enviando = true;
    renderizar();

    try {
      const resposta = produtoId
        ? await consultarAssistente({ pergunta, faqId, produtoId, contexto })
        : responderComGuia(contexto, pergunta, faqId);
      if (!estado.ativo || sequencia !== estado.sequenciaEnvio) return;
      estado.mensagens.push(resposta);
    } catch (erro) {
      if (!estado.ativo || sequencia !== estado.sequenciaEnvio) return;
      if (erro?.status === 429) {
        estado.mensagens.push({
          papel: 'assistente',
          texto: 'Recebi muitas perguntas em pouco tempo. Aguarde um instante e tente novamente.',
          origem: 'Limite temporário',
        });
      } else {
        const respostaLocal = responderComGuia(contexto, pergunta, faqId);
        estado.mensagens.push(respostaLocal.encontrada
          ? { ...respostaLocal, texto: `O assistente está temporariamente indisponível. ${respostaLocal.texto}` }
          : {
            papel: 'assistente',
            texto: 'Não foi possível consultar o assistente agora. O guia de montagem continua disponível; tente novamente mais tarde ou use o contato oficial.',
            origem: 'Serviço temporariamente indisponível',
            precisaDeContato: true,
          });
      }
    } finally {
      if (estado.ativo && sequencia === estado.sequenciaEnvio) {
        estado.enviando = false;
        renderizar();
        dialogoAtual?.querySelector('.assistente-campo-pergunta')?.focus();
      }
    }
  }

  /**
   * Consulta o endpoint de perguntas quando o contrato público oferece o ID do produto.
   * @param {Object} dados - Campos válidos para a API de assistente.
   * @returns {Promise<Object>} Resposta exibível com origem real da API.
   */
  async function consultarAssistente({ pergunta, faqId, produtoId, contexto }) {
    const corpo = { produtoId, pergunta };
    const instalacaoId = contexto.identificador || contexto.instalacao?.id;
    if (instalacaoId) corpo.instalacaoId = instalacaoId;
    if (Number.isInteger(faqId) && faqId > 0) corpo.faqId = faqId;

    const resposta = await api.post('/api/assistente/perguntas', corpo);
    const origem = String(resposta?.origem || '');
    return {
      papel: 'assistente',
      texto: String(resposta?.resposta || 'O assistente não retornou uma resposta. Tente novamente.'),
      origem: resposta?.fonte
        ? `Fonte: ${String(resposta.fonte)} · Origem: ${ORIGENS_RESPOSTA[origem] || origem}`
        : origem
          ? `Origem: ${ORIGENS_RESPOSTA[origem] || 'Resposta do assistente'} (${origem})`
          : 'Resposta do assistente',
      encaminhada: origem === 'ENCAMINHADA',
    };
  }

  /**
   * Responde usando somente textos e listas realmente fornecidos no guia público.
   * @param {Object} contexto - Guia e etapa atual.
   * @param {string} pergunta - Pergunta da pessoa.
   * @returns {Object} Resposta local sem alegar uso de IA.
   */
  function responderComGuia(contexto, pergunta, faqId = null) {
    const guia = contexto.guia || {};
    const produto = guia.produto || {};
    const etapa = contexto.etapa;
    const normalizada = normalizar(pergunta);
    const faqs = Array.isArray(guia.faq) ? guia.faq : [];
    const faqCorrespondente = faqs.find((item) => {
      const id = Number(item?.id ?? item?.faqId);
      const perguntaFaq = normalizar(item?.pergunta || item?.texto || '');
      return (faqId && id === faqId) || (perguntaFaq && perguntaFaq === normalizada);
    });
    if (faqCorrespondente?.resposta) {
      return criarRespostaLocal(`Resposta do guia:\n${faqCorrespondente.resposta}`, true);
    }

    const respostasDiretas = [
      {
        termos: ['ferramenta', 'ferramentas', 'material', 'materiais'],
        valor: listaDoGuia(guia.ferramentas),
        rotulo: 'Ferramentas e materiais',
      },
      { termos: ['peca', 'pecas', 'componente', 'componentes'], valor: listaDoGuia(guia.pecas), rotulo: 'Peças' },
    ];

    for (const resposta of respostasDiretas) {
      if (resposta.termos.some((termo) => normalizada.includes(termo))) {
        return criarRespostaLocal(resposta.valor
          ? `${resposta.rotulo} informadas no guia:\n${resposta.valor}`
          : `O guia não informou ${resposta.rotulo.toLowerCase()}.`, Boolean(resposta.valor));
      }
    }

    if (/(peso|pesa|kg|pesada|massa)/.test(normalizada)) {
      const valor = produto.pesoKg;
      return criarRespostaLocal(valor === null || valor === undefined
        ? 'O peso do produto não foi informado no guia.'
        : `O guia informa o peso do produto como ${valor} kg.`, valor !== null && valor !== undefined);
    }
    if (/(norma|normas)/.test(normalizada)) {
      return criarRespostaLocal(produto.norma
        ? `A norma informada no guia é ${produto.norma}.`
        : 'O guia não informou uma norma para este produto.', Boolean(produto.norma));
    }
    if (/(tempo|duracao|demora)/.test(normalizada)) {
      return criarRespostaLocal(produto.tempoEstimadoMin
        ? `O tempo estimado informado no guia é ${produto.tempoEstimadoMin} minutos.`
        : 'O guia não informou o tempo estimado de montagem.', Boolean(produto.tempoEstimadoMin));
    }

    if (etapa && /(alerta|atencao|cuidado|critica|risco)/.test(normalizada)) {
      return criarRespostaLocal(etapa.alerta
        ? `Alerta da etapa ${etapa.ordem}: ${etapa.alerta}`
        : 'Esta etapa não tem um alerta adicional informado no guia.', true);
    }

    if (etapa && /(checklist|conferir|conferencia|itens|marcar|verificar)/.test(normalizada)) {
      const itens = listaDoGuia(etapa.checklist);
      return criarRespostaLocal(itens
        ? `Checklist da etapa ${etapa.ordem}:\n${itens}`
        : 'Esta etapa não possui itens de checklist informados.', true);
    }

    if (etapa && /(etapa|fazer|montagem|instalar|passo|procedimento)/.test(normalizada)) {
      return criarRespostaEtapa(etapa);
    }

    const resultado = buscarTrechoRelevante(contexto, pergunta);
    if (resultado) return criarRespostaLocal(resultado, true);

    return {
      papel: 'assistente',
      texto: 'Não encontrei essa informação no conteúdo deste guia. Posso ajudar com as peças, ferramentas, alertas, checklist e instruções que o guia apresenta.',
      origem: 'Guia de montagem',
      precisaDeContato: true,
      encontrada: false,
    };
  }

  /**
   * Empacota uma resposta local e registra que ela veio do conteúdo público do guia.
   * @param {string} texto - Conteúdo extraído do guia.
   * @param {boolean} encontrada - Indica se há conteúdo correspondente.
   * @returns {Object} Mensagem para o histórico.
   */
  function criarRespostaLocal(texto, encontrada) {
    return {
      papel: 'assistente',
      texto: limitarTexto(texto || 'Essa informação não foi preenchida no guia.'),
      origem: 'Guia de montagem',
      precisaDeContato: !encontrada,
      encontrada,
    };
  }

  /**
   * Resume o conteúdo presente na etapa atual sem completar instruções ausentes.
   * @param {Object} etapa - Etapa fornecida pelo servidor.
   * @returns {Object} Resposta com título, instrução, alerta e checklist existentes.
   */
  function criarRespostaEtapa(etapa) {
    const partes = [];
    if (etapa.titulo) partes.push(`Etapa ${etapa.ordem}: ${etapa.titulo}.`);
    if (etapa.texto) partes.push(`Instrução do guia: ${etapa.texto}`);
    if (etapa.alerta) partes.push(`Atenção: ${etapa.alerta}`);
    const checklist = listaDoGuia(etapa.checklist);
    if (checklist) partes.push(`Checklist:\n${checklist}`);
    return criarRespostaLocal(partes.length
      ? partes.join('\n\n')
      : 'O guia não informou instruções para esta etapa.', partes.length > 0);
  }

  /**
   * Busca o trecho do guia que compartilha mais palavras relevantes com a pergunta.
   * @param {Object} contexto - Guia e etapa atuais.
   * @param {string} pergunta - Texto digitado pela pessoa.
   * @returns {string|null} Trecho literal ou null quando não há relação suficiente.
   */
  function buscarTrechoRelevante(contexto, pergunta) {
    const tokens = new Set(normalizar(pergunta).split(' ').filter((token) => token.length > 2 && !PALAVRAS_IGNORADAS.has(token)));
    if (!tokens.size) return null;
    const candidatos = [];
    const guia = contexto.guia || {};
    const etapa = contexto.etapa;
    if (etapa) {
      adicionarCandidato(candidatos, etapa.titulo, `Etapa ${etapa.ordem}: ${etapa.titulo}`);
      adicionarCandidato(candidatos, etapa.texto, `Instrução da etapa ${etapa.ordem}: ${etapa.texto}`);
      adicionarCandidato(candidatos, etapa.alerta, `Alerta da etapa ${etapa.ordem}: ${etapa.alerta}`);
      (etapa.checklist || []).forEach((item) => adicionarCandidato(candidatos, textoDoItem(item), `Checklist: ${textoDoItem(item)}`));
    }
    (guia.pecas || []).forEach((item) => adicionarCandidato(candidatos, textoDoItem(item), `Peça: ${textoDoItem(item)}`));
    (guia.ferramentas || []).forEach((item) => adicionarCandidato(candidatos, textoDoItem(item), `Ferramenta ou material: ${textoDoItem(item)}`));

    const melhor = candidatos
      .map((candidato) => ({ ...candidato, pontos: pontuarCandidato(candidato.texto, tokens) }))
      .sort((a, b) => b.pontos - a.pontos)[0];
    return melhor?.pontos ? limitarTexto(melhor.resposta) : null;
  }

  /**
   * Adiciona um item pesquisável e sua forma de resposta ao conjunto local.
   * @param {Array<Object>} candidatos - Opções comparadas com a pergunta.
   * @param {string} texto - Texto de referência.
   * @param {string} resposta - Texto a devolver caso haja correspondência.
   * @returns {void}
   */
  function adicionarCandidato(candidatos, texto, resposta) {
    if (texto && String(texto).trim()) candidatos.push({ texto: String(texto), resposta });
  }

  /**
   * Pontua um trecho pela quantidade de palavras significativas compartilhadas.
   * @param {string} texto - Texto do guia.
   * @param {Set<string>} tokensPergunta - Palavras normalizadas da pergunta.
   * @returns {number} Relevância simples entre o texto e a pergunta.
   */
  function pontuarCandidato(texto, tokensPergunta) {
    const tokensTexto = new Set(normalizar(texto).split(' '));
    return [...tokensPergunta].reduce((total, token) => total + Number(tokensTexto.has(token)), 0);
  }

  /**
   * Retorna as perguntas do FAQ público ou opções formadas pelo contexto do guia.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {Array<{pergunta:string,faqId:number|null}>} Perguntas para os botões rápidos.
   */
  function perguntasSugeridas(contexto) {
    const guia = contexto.guia || {};
    const faqs = Array.isArray(guia.faq) ? guia.faq : [];
    const perguntasFaq = faqs
      .map((item) => ({
        pergunta: String(item?.pergunta || item?.texto || '').trim(),
        faqId: Number.isInteger(Number(item?.id ?? item?.faqId)) && Number(item?.id ?? item?.faqId) > 0
          ? Number(item.id ?? item.faqId)
          : null,
      }))
      .filter((item) => item.pergunta)
      .slice(0, 4);
    if (perguntasFaq.length) return perguntasFaq;

    if (contexto.etapa) {
      const opcoes = [];
      if (contexto.etapa.texto) opcoes.push('O que devo fazer nesta etapa?');
      if (contexto.etapa.checklist?.length) opcoes.push('Quais itens devo conferir?');
      if (contexto.etapa.alerta) opcoes.push('Há algum alerta importante?');
      return opcoes.slice(0, 3).map((pergunta) => ({ pergunta, faqId: null }));
    }
    return [
      ...(guia.pecas?.length ? ['Quais peças devo separar?'] : []),
      ...(guia.ferramentas?.length ? ['Quais ferramentas e materiais preciso?'] : []),
      ...(guia.produto?.pesoKg !== null && guia.produto?.pesoKg !== undefined ? ['Qual é o peso do produto?'] : []),
    ].slice(0, 3).map((pergunta) => ({ pergunta, faqId: null }));
  }

  /**
   * Cria uma mensagem de boas-vindas que explica o escopo da resposta sem simular IA.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {string} Boas-vindas contextualizadas.
   */
  function textoBoasVindas(contexto) {
    const etapa = contexto.etapa;
    const base = obterProdutoId(contexto.guia)
      ? 'Posso consultar o assistente sobre este guia e a etapa atual.'
      : 'Neste momento, não consigo consultar o assistente conectado. Vou responder somente com as informações publicadas neste guia.';
    return etapa?.titulo ? `${base} Estamos na etapa ${etapa.ordem}: ${etapa.titulo}.` : base;
  }

  /**
   * Cria um link externo para o contato WhatsApp já declarado no cabeçalho do guia.
   * A mensagem inclui apenas o produto e a etapa; nunca inclui a conversa.
   * @param {string} rotulo - Texto visível do link.
   * @param {Object} contexto - Guia e etapa atuais.
   * @returns {HTMLAnchorElement|null} Link seguro ou null sem contato aprovado.
   */
  function criarLinkContato(rotulo, contexto) {
    const contato = container?.querySelector('.guia-app .guia-contato-cabecalho');
    if (!contato?.href) return null;
    let destino;
    try {
      destino = new URL(contato.href);
    } catch {
      return null;
    }
    if (destino.protocol !== 'https:' || destino.hostname !== 'wa.me') return null;

    const produto = contexto.guia?.produto?.nome;
    const etapa = contexto.etapa;
    const contextoContato = [
      produto ? `Produto: ${produto}` : '',
      etapa ? `Etapa ${etapa.ordem}: ${etapa.titulo || ''}` : '',
    ].filter(Boolean).join('. ');
    if (contextoContato) destino.searchParams.set('text', `Preciso de ajuda com a montagem. ${contextoContato}.`);

    const link = document.createElement('a');
    link.className = 'assistente-link-contato';
    link.href = destino.toString();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = rotulo;
    return link;
  }

  /**
   * Lê o identificador numérico somente de campos que possam vir no guia público.
   * @param {Object} guia - Resposta pública do guia.
   * @returns {number|null} Identificador válido ou null até o contrato disponibilizá-lo.
   */
  function obterProdutoId(guia) {
    const valor = guia?.produto?.id ?? guia?.produtoId;
    const produtoId = Number(valor);
    return Number.isInteger(produtoId) && produtoId > 0 ? produtoId : null;
  }

  /**
   * Converte campos textuais de itens simples sem interpretar marcação HTML.
   * @param {string|Object} item - Item de peça, ferramenta ou checklist.
   * @returns {string} Texto já presente no objeto recebido.
   */
  function textoDoItem(item) {
    return typeof item === 'string' ? item : String(item?.texto || item?.nome || '');
  }

  /**
   * Formata uma lista de textos do guia sem inventar quantidades ou orientações.
   * @param {Array<string|Object>} itens - Itens publicados para o guia.
   * @returns {string} Lista em linhas ou string vazia.
   */
  function listaDoGuia(itens) {
    return Array.isArray(itens)
      ? itens.map(textoDoItem).filter(Boolean).map((texto) => `• ${texto}`).join('\n')
      : '';
  }

  /**
   * Normaliza texto para comparação sem alterar o texto que será apresentado.
   * @param {string} texto - Entrada a comparar.
   * @returns {string} Texto sem acentos e em minúsculas.
   */
  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /**
   * Limita mensagens baseadas no guia para evitar balões excessivamente longos.
   * @param {string} texto - Texto da resposta.
   * @returns {string} Resposta completa ou reduzida em um limite legível.
   */
  function limitarTexto(texto) {
    const valor = String(texto || '').trim();
    if (valor.length <= 1600) return valor;
    return `${valor.slice(0, 1597).trimEnd()}…`;
  }

  return { renderizar, desmontar };
}

/**
 * Cria um elemento HTML e define o texto por textContent, sem interpretar marcação.
 * @param {string} tag - Nome da tag permitida.
 * @param {string} [classe=''] - Classe CSS do elemento.
 * @param {string} [texto=''] - Texto simples opcional.
 * @returns {HTMLElement} Elemento configurado.
 */
function criarElemento(tag, classe = '', texto = '') {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
}

/**
 * Cria um ícone Bootstrap decorativo para os controles do painel.
 * @param {string} classe - Classe Bootstrap Icons.
 * @returns {HTMLElement} Ícone marcado como decorativo.
 */
function criarIcone(classe) {
  const icone = criarElemento('i', `bi ${classe}`);
  icone.setAttribute('aria-hidden', 'true');
  return icone;
}
