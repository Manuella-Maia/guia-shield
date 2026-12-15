// Renderização dos 4 estados do resultado e da galeria de produtos. Frente: A.
// Alinhado ao contrato GET /api/produtos e POST /api/recomendacoes do backend.

import { resolverUrlImagem } from '../js/imagens.js';

const WHATSAPP_PADRAO =
  'https://wa.me/5531988953637?text=Ol%C3%A1!%20Preciso%20de%20ajuda%20para%20escolher%20uma%20caixa%20Ecocaixas.';

/**
 * Classifica o estado visual do resultado a partir da resposta da API ou erro.
 * Função pura (sem DOM) para facilitar testes unitários.
 * @returns {'erro' | 'recomendado' | 'sem_compativel' | 'orientacao_geral'}
 */
export function classificarEstadoResultado(resposta, erro = null) {
  if (erro || !resposta || typeof resposta !== 'object') {
    return 'erro';
  }

  if (!resposta.geral && resposta.produto) {
    return 'recomendado';
  }

  const texto = `${resposta.aviso || ''} ${resposta.justificativa || ''}`.toLowerCase();
  if (texto.includes('nenhum produto')) {
    return 'sem_compativel';
  }

  return 'orientacao_geral';
}

function criarPlaceholder(texto = 'Imagem indisponível') {
  const bloco = document.createElement('div');
  bloco.className = 'd-flex flex-column align-items-center justify-content-center text-body-secondary py-4';

  const icone = document.createElement('i');
  icone.className = 'bi bi-box-seam fs-1';
  icone.setAttribute('aria-hidden', 'true');

  const legenda = document.createElement('span');
  legenda.className = 'small mt-1';
  legenda.textContent = texto;

  bloco.append(icone, legenda);
  return bloco;
}

/** Cria a área de imagem do produto com fallback seguro via addEventListener (CSP). */
function criarMidiaProduto(imagemUrl, nomeProduto) {
  const caixa = document.createElement('div');
  caixa.className = 'img d-flex align-items-center justify-content-center p-2';
  const src = resolverUrlImagem(imagemUrl);

  if (!src) {
    caixa.appendChild(criarPlaceholder());
    return caixa;
  }

  const img = document.createElement('img');
  img.src = src;
  img.alt = nomeProduto || 'Produto Ecocaixas';
  img.loading = 'lazy';
  img.addEventListener('error', () => {
    caixa.replaceChildren(criarPlaceholder());
  });

  caixa.appendChild(img);
  return caixa;
}

function criarItemLista(iconeClasse, texto) {
  const li = document.createElement('li');
  li.className = 'list-group-item';

  const icone = document.createElement('i');
  icone.className = `bi ${iconeClasse}`;
  icone.setAttribute('aria-hidden', 'true');

  const span = document.createElement('span');
  span.textContent = texto;

  li.append(icone, span);
  return li;
}

function criarBotaoWhatsapp(url, rotulo = 'Falar com a Ecocaixas') {
  const link = document.createElement('a');
  link.className = 'btn btn-eco-o w-100';
  link.href = url || WHATSAPP_PADRAO;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';

  const icone = document.createElement('i');
  icone.className = 'bi bi-whatsapp me-1';
  icone.setAttribute('aria-hidden', 'true');

  link.append(icone, document.createTextNode(rotulo));
  return link;
}

function criarAviso(texto, alerta = false) {
  const box = document.createElement('div');
  box.className = alerta ? 'aviso alerta' : 'aviso';
  box.textContent = texto;
  return box;
}

/** Renderiza a galeria de produtos em #grade com destaque opcional do recomendado. */
export function renderizarGaleria(
  containerGrade,
  produtos = [],
  { slugDestaque = null, aoAbrirMapa } = {}
) {
  if (!containerGrade) return;

  if (!Array.isArray(produtos) || produtos.length === 0) {
    const vazio = document.createElement('div');
    vazio.className = 'col-12';
    const alerta = document.createElement('div');
    alerta.className = 'alert alert-light border text-body-secondary';
    alerta.textContent = 'Nenhum produto disponível no catálogo no momento.';
    vazio.appendChild(alerta);
    containerGrade.replaceChildren(vazio);
    return;
  }

  const colunas = produtos.map((produto) => {
    const col = document.createElement('div');
    col.className = 'col';

    const card = document.createElement('article');
    const ehDestaque = Boolean(slugDestaque && produto.slug === slugDestaque);
    card.className = ehDestaque
      ? 'card h-100 position-relative produto rec'
      : 'card h-100 position-relative produto';

    const selo = document.createElement('span');
    selo.className = 'badge text-bg-success tag-rec';
    selo.textContent = 'Recomendada';

    const header = document.createElement('div');
    header.className = 'card-header';
    header.textContent = produto.nome;

    const midia = criarMidiaProduto(produto.imagem, produto.nome);

    const lista = document.createElement('ul');
    lista.className = 'list-group list-group-flush flex-grow-1';
    lista.appendChild(criarItemLista('bi-rulers', `Medida interna: ${produto.medidaInterna}`));
    lista.appendChild(criarItemLista('bi-speedometer2', `Peso: ${produto.pesoKg} kg`));
    if (produto.dnMin || produto.dnMax) {
      lista.appendChild(
        criarItemLista('bi-diagram-3', `DN: ${produto.dnMin} a ${produto.dnMax} mm`)
      );
    }

    const rodape = document.createElement('div');
    rodape.className = 'card-footer bg-transparent border-0 pt-0 pb-3 px-3';

    const btnMapa = document.createElement('button');
    btnMapa.type = 'button';
    btnMapa.className = 'btn btn-sm btn-eco-o w-100';
    btnMapa.textContent = 'Ver mapa de conexões';
    btnMapa.addEventListener('click', () => aoAbrirMapa?.(produto, null));

    rodape.appendChild(btnMapa);
    card.append(selo, header, midia, lista, rodape);
    col.appendChild(card);
    return col;
  });

  containerGrade.replaceChildren(...colunas);
}

/** Limpa a área de resultado em #resultado. */
export function limparResultado(containerResultado) {
  if (!containerResultado) return;
  containerResultado.replaceChildren();
}

/** Renderiza um dos 4 estados do resultado da recomendação em #resultado. */
export function renderizarResultado(
  containerResultado,
  resposta,
  { erro = null, aoAbrirMapa } = {}
) {
  if (!containerResultado) return;

  const estado = classificarEstadoResultado(resposta, erro);
  const card = document.createElement('div');
  card.className = estado === 'erro' ? 'card border-danger rounded-4' : 'card res rounded-4';

  const body = document.createElement('div');
  body.className = 'card-body p-3 d-grid gap-2';

  if (estado === 'erro') {
    const titulo = document.createElement('h2');
    titulo.className = 'h6 text-danger fw-bold mb-0';
    titulo.textContent = 'Não foi possível concluir a recomendação';

    const msg = document.createElement('p');
    msg.className = 'small text-body-secondary mb-0';
    msg.textContent =
      'Ocorreu um problema ao consultar o catálogo. Tente novamente em alguns instantes.';

    body.append(titulo, msg, criarBotaoWhatsapp(WHATSAPP_PADRAO));
    card.appendChild(body);
    containerResultado.replaceChildren(card);
    return;
  }

  if (estado === 'orientacao_geral' || estado === 'sem_compativel') {
    const titulo = document.createElement('h2');
    titulo.className = 'h6 text-eco fw-bold mb-0';
    titulo.textContent =
      estado === 'sem_compativel' ? 'Nenhum produto compatível' : 'Orientação geral';

    const aviso = criarAviso(
      resposta.aviso ||
        'Fale com nossa equipe para receber uma indicação sob medida para a sua obra.'
    );

    const just = document.createElement('p');
    just.className = 'small text-body-secondary mb-0';
    just.textContent = resposta.justificativa || '';

    body.append(titulo, aviso);
    if (resposta.justificativa) body.appendChild(just);
    body.appendChild(criarBotaoWhatsapp(resposta.whatsappUrl));

    card.appendChild(body);
    containerResultado.replaceChildren(card);
    return;
  }

  // Estado 'recomendado'
  const { produto } = resposta;

  const tag = document.createElement('span');
  tag.className = 'badge text-bg-success align-self-start';
  tag.textContent = 'Produto recomendado';

  const titulo = document.createElement('h2');
  titulo.className = 'h5 text-eco fw-bold mb-0';
  titulo.textContent = produto.nome;

  const sub = document.createElement('div');
  sub.className = 'small text-body-secondary';
  sub.textContent = `${produto.categoria} · Medida interna: ${produto.medidaInterna} · ${produto.pesoKg} kg`;

  const midia = criarMidiaProduto(produto.imagem, produto.nome);

  const just = document.createElement('p');
  just.className = 'small mb-0';
  just.textContent = resposta.justificativa || '';

  body.append(tag, titulo, sub, midia);
  if (resposta.justificativa) body.appendChild(just);

  if (produto.pesoAlto) {
    body.appendChild(
      criarAviso(
        `Peça pesada (${produto.pesoKg} kg): organize apoio para transporte e posicionamento.`,
        true
      )
    );
  }

  body.appendChild(
    criarAviso(
      `O nome "${produto.nome}" não é a medida interna. Medida interna: ${produto.medidaInterna}.`
    )
  );

  const btnMapa = document.createElement('button');
  btnMapa.type = 'button';
  btnMapa.className = 'btn btn-eco w-100';
  btnMapa.textContent = 'Ver mapa de conexões';
  btnMapa.addEventListener('click', () => aoAbrirMapa?.(produto, resposta.dn ?? null));
  body.appendChild(btnMapa);

  if (produto.guiaPublicado) {
    const linkGuia = document.createElement('a');
    linkGuia.className = 'btn btn-eco-o w-100';
    linkGuia.href = `/guia/${encodeURIComponent(produto.slug)}`;
    linkGuia.textContent = 'Ver guia de montagem';
    body.appendChild(linkGuia);
  }

  body.appendChild(criarBotaoWhatsapp(resposta.whatsappUrl));

  card.appendChild(body);
  containerResultado.replaceChildren(card);
}
