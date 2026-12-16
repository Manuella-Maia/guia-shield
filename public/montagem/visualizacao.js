/** Cria conteúdo textual sem interpretar dados cadastrados como marcação HTML. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Mostra uma lista de itens do produto com um estado vazio claro. */
function criarLista(rotulo, itens) {
  const secao = criarElemento('section', 'guia-lista-card');
  secao.append(criarElemento('h2', '', rotulo));
  if (!itens?.length) {
    secao.append(criarElemento('p', 'guia-texto-suave', 'Nenhum item informado.'));
    return secao;
  }

  const lista = document.createElement('ul');
  itens.forEach((item) => lista.append(criarElemento('li', '', item)));
  secao.append(lista);
  return secao;
}

/** Exibe uma etapa, seu alerta, checklist e imagem quando esses dados existem. */
function criarEtapa(etapa) {
  const cartao = criarElemento('article', 'guia-etapa-card');
  const cabecalho = criarElemento('div', 'guia-etapa-cabecalho');
  cabecalho.append(
    criarElemento('span', 'guia-etapa-numero', String(etapa.ordem)),
    criarElemento('h3', '', etapa.titulo || 'Etapa sem título'),
  );
  cartao.append(cabecalho, criarElemento('p', 'guia-etapa-texto', etapa.texto || ''));

  if (etapa.alerta) {
    const alerta = criarElemento('aside', 'guia-etapa-alerta');
    alerta.setAttribute('role', 'note');
    alerta.append(criarElemento('strong', '', 'Atenção'), criarElemento('p', '', etapa.alerta));
    cartao.append(alerta);
  }

  if (etapa.checklist?.length) {
    const checklist = criarElemento('section', 'guia-checklist');
    checklist.append(criarElemento('h4', '', etapa.critica ? 'Checklist obrigatório' : 'Checklist'));
    const lista = document.createElement('ul');
    etapa.checklist.forEach((item) => {
      const texto = typeof item === 'string' ? item : item.texto;
      lista.append(criarElemento('li', '', texto));
    });
    checklist.append(lista);
    cartao.append(checklist);
  } else if (etapa.critica) {
    cartao.append(criarElemento('p', 'guia-etapa-alerta', 'Esta etapa crítica ainda não possui itens de checklist.'));
  }

  if (etapa.imagem) {
    // O servidor armazena somente nomes de arquivo; a codificação mantém o caminho restrito à pasta de imagens.
    const imagem = criarElemento('img', 'guia-etapa-imagem');
    imagem.src = `/uploads/imagens/${encodeURIComponent(etapa.imagem)}`;
    imagem.alt = `Imagem da etapa ${etapa.ordem}`;
    imagem.loading = 'lazy';
    imagem.addEventListener('error', () => imagem.remove(), { once: true });
    cartao.append(imagem);
  }
  return cartao;
}

/** Renderiza a mesma apresentação do guia para o cliente e para a prévia administrativa. */
export function criarVisualizacaoGuia(guia, { modoPrevia = false } = {}) {
  const pagina = criarElemento('article', `guia-visualizacao ${modoPrevia ? 'guia-visualizacao-previa' : ''}`);
  if (modoPrevia) {
    const aviso = criarElemento('aside', 'guia-aviso-previa', 'Esta é uma prévia somente de leitura. Nenhuma instalação ou progresso foi criado.');
    aviso.setAttribute('role', 'status');
    pagina.append(aviso);
  }

  const produto = guia.produto || {};
  const cabecalho = criarElemento('header', 'guia-cabecalho');
  cabecalho.append(
    criarElemento('p', 'guia-identificador', produto.slug || ''),
    criarElemento('h1', '', produto.nome || 'Guia de montagem'),
  );

  const resumo = criarElemento('dl', 'guia-resumo');
  const informacoes = [
    ['Norma', produto.norma],
    ['Peso', produto.pesoKg == null ? null : `${produto.pesoKg} kg`],
    ['Tempo estimado', produto.tempoEstimadoMin == null ? null : `${produto.tempoEstimadoMin} min`],
  ].filter(([, valor]) => valor !== null && valor !== undefined && valor !== '');
  informacoes.forEach(([rotulo, valor]) => {
    const campo = criarElemento('div', 'guia-resumo-item');
    campo.append(criarElemento('dt', '', rotulo), criarElemento('dd', '', String(valor)));
    resumo.append(campo);
  });
  cabecalho.append(resumo);
  pagina.append(cabecalho);

  if (produto.imagem) {
    const imagemProduto = criarElemento('img', 'guia-imagem-produto');
    imagemProduto.src = `/uploads/imagens/${encodeURIComponent(produto.imagem)}`;
    imagemProduto.alt = `Produto ${produto.nome || ''}`;
    imagemProduto.addEventListener('error', () => imagemProduto.remove(), { once: true });
    pagina.append(imagemProduto);
  }

  const materiais = criarElemento('div', 'guia-materiais');
  materiais.append(criarLista('Peças', guia.pecas), criarLista('Ferramentas', guia.ferramentas));
  pagina.append(materiais);

  const etapas = criarElemento('section', 'guia-etapas');
  etapas.append(criarElemento('h2', '', 'Etapas de montagem'));
  if (!guia.etapas?.length) {
    etapas.append(criarElemento('p', 'guia-texto-suave', 'Ainda não há etapas cadastradas neste guia.'));
  } else {
    guia.etapas.forEach((etapa) => etapas.append(criarEtapa(etapa)));
  }
  pagina.append(etapas);
  return pagina;
}
