/** Cria nós da ficha técnica sem interpretar valores da API como HTML. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Substitui valores ausentes por um traço para deixar explícito que não há dado cadastrado. */
function formatarValor(valor) {
  return valor === null || valor === undefined || valor === '' ? '—' : String(valor);
}

/** Produz um par termo/valor dentro do <dl> da ficha. */
function criarCampoTecnico(rotulo, valor) {
  const campo = criarElemento('div', 'technical-item');
  campo.append(
    criarElemento('dt', '', rotulo),
    criarElemento('dd', '', formatarValor(valor)),
  );
  return campo;
}

/** Renderiza listas de peças ou ferramentas, inclusive quando ainda estão vazias. */
function criarListaTecnica(rotulo, itens) {
  const cartao = criarElemento('section', 'technical-list-card');
  cartao.append(criarElemento('h3', '', rotulo));

  if (!itens?.length) {
    cartao.append(criarElemento('p', 'technical-empty', 'Nenhum item informado.'));
    return cartao;
  }

  const lista = document.createElement('ul');
  itens.forEach((item) => lista.append(criarElemento('li', '', item)));
  cartao.append(lista);
  return cartao;
}

/** Mostra os campos técnicos recebidos, sem permitir edição nesta seção. */
export function renderDados(container, produto) {
  const paginaDados = criarElemento('section', 'technical-page');
  const tituloSecao = criarElemento('div', 'section-heading');
  tituloSecao.append(
    criarElemento('h2', '', 'Dados técnicos'),
    criarElemento('p', '', 'Informações do produto cadastradas na ficha técnica.'),
  );

  // Este aviso explica por que a tela não oferece controles de edição para os dados técnicos.
  const avisoSomenteLeitura = criarElemento('aside', 'technical-lock');
  avisoSomenteLeitura.setAttribute('aria-label', 'Dados somente para leitura');
  const iconeCadeado = criarElemento('i', 'bi bi-lock technical-lock-icon');
  iconeCadeado.setAttribute('aria-hidden', 'true');

  const textoAviso = criarElemento('div');
  textoAviso.append(
    criarElemento('strong', '', 'MBR Shield Lock · somente leitura'),
    criarElemento('p', '', 'As especificações do produto são protegidas. Esta tela permite apenas consulta.'),
  );
  avisoSomenteLeitura.append(iconeCadeado, textoAviso);

  const fichaTecnica = criarElemento('dl', 'technical-grid');
  // Esta aba é deliberadamente somente leitura. Cada linha relaciona o rótulo da interface
  // à propriedade correspondente da ficha técnica enviada pela API.
  const camposTecnicos = [
    ['Código do produto', produto.slug],
    ['Categoria', produto.categoria],
    ['Sistema hidráulico', produto.sistema],
    ['Carga', produto.carga],
    ['Norma', produto.norma],
    ['Diâmetro nominal mínimo', produto.dnMin],
    ['Diâmetro nominal máximo', produto.dnMax],
    ['Entradas máximas', produto.entradasMax],
    ['Medida interna', produto.medidaInterna],
    ['Peso', produto.pesoKg == null ? null : `${produto.pesoKg} kg`],
    ['Tempo estimado', produto.tempoEstimadoMin == null ? null : `${produto.tempoEstimadoMin} min`],
  ];
  // A mesma função trata campos comuns e valores formatados (peso e tempo).
  camposTecnicos.forEach(([rotulo, valor]) => fichaTecnica.append(criarCampoTecnico(rotulo, valor)));

  const listasTecnicas = criarElemento('div', 'technical-lists');
  // Peças e ferramentas são listas separadas da grade de valores simples.
  listasTecnicas.append(
    criarListaTecnica('Peças', produto.pecas),
    criarListaTecnica('Ferramentas', produto.ferramentas),
  );

  const motivoRecomendacao = criarElemento('section', 'technical-reason');
  motivoRecomendacao.append(
    criarElemento('h3', '', 'Motivo da recomendação'),
    criarElemento('p', '', formatarValor(produto.motivoRecomendacao)),
  );

  paginaDados.append(tituloSecao, avisoSomenteLeitura, fichaTecnica, listasTecnicas, motivoRecomendacao);
  container.replaceChildren(paginaDados);
}
