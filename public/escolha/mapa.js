// Mapa interativo de conexões do Guia de Escolha (Task 04). Frente: A.
// Alinhado ao contrato GET /api/produtos/:slug/mapa?dn= do backend.

import { api } from '../js/api.js';
import { resolverUrlImagem } from '../js/imagens.js';

/**
 * Busca os pontos do mapa de conexões do produto, enviando `?dn=` quando informado.
 * @param {string} slug
 * @param {number|string|null} [dn]
 */
export async function buscarMapaProduto(slug, dn = null) {
  const base = `/api/produtos/${encodeURIComponent(slug)}/mapa`;
  const caminho = dn != null && dn !== '' ? `${base}?dn=${encodeURIComponent(String(dn))}` : base;
  return api.get(caminho);
}

/** Garante a exibição da medida com o DN escolhido caso haja marcador `{tubo}`. */
export function formatarMedidaPonto(medida, dn = null) {
  const texto = typeof medida === 'string' ? medida : '';
  const valorTubo = dn != null && dn !== '' ? `Ø ${dn} mm` : 'conforme o tubo';
  return texto.replaceAll('{tubo}', valorTubo);
}

/** Verifica se o mapa possui imagem do produto e ao menos um ponto cadastrado. */
export function mapaDisponivel(produto, dadosMapa) {
  return Boolean(
    (produto?.imagemMapa || produto?.imagem || dadosMapa?.imagemMapa) &&
      Array.isArray(dadosMapa?.pontos) &&
      dadosMapa.pontos.length > 0
  );
}

function renderizarMapaIndisponivel(palco, aviso, lateral, vazio, conteudo) {
  if (palco) {
    const box = document.createElement('div');
    box.className = 'd-flex flex-column align-items-center justify-content-center text-body-secondary py-5';

    const icone = document.createElement('i');
    icone.className = 'bi bi-map fs-1';
    icone.setAttribute('aria-hidden', 'true');

    const msg = document.createElement('p');
    msg.className = 'fw-semibold mb-0 mt-2';
    msg.textContent = 'Mapa indisponível';

    box.append(icone, msg);
    palco.replaceChildren(box);
  }

  if (aviso) aviso.textContent = '';
  if (vazio) vazio.hidden = false;
  if (conteudo) {
    conteudo.hidden = true;
    conteudo.replaceChildren();
  }
  lateral?.classList.remove('aberto');
}

function renderizarDetalhesPonto(conteudo, vazio, lateral, ponto, dn) {
  if (!conteudo) return;

  const badge = document.createElement('span');
  badge.className = 'badge text-bg-success align-self-start mb-2';
  badge.textContent = `Ponto ${ponto.numero}`;

  const titulo = document.createElement('h3');
  titulo.className = 'h5 text-eco fw-bold mb-2';
  titulo.textContent = ponto.nome;

  const medida = document.createElement('p');
  medida.className = 'mb-2';
  const medLabel = document.createElement('strong');
  medLabel.textContent = 'Medida: ';
  medida.append(medLabel, document.createTextNode(formatarMedidaPonto(ponto.medida, dn)));

  const encaixe = document.createElement('p');
  encaixe.className = 'small mb-2';
  const encLabel = document.createElement('strong');
  encLabel.textContent = 'Encaixe: ';
  encaixe.append(encLabel, document.createTextNode(ponto.encaixe || ''));

  const elementos = [badge, titulo, medida, encaixe];

  if (ponto.dica) {
    const dica = document.createElement('div');
    dica.className = 'dica mt-2';
    const dicaLabel = document.createElement('strong');
    dicaLabel.textContent = 'Dica: ';
    dica.append(dicaLabel, document.createTextNode(ponto.dica));
    elementos.push(dica);
  }

  conteudo.replaceChildren(...elementos);
  conteudo.hidden = false;
  if (vazio) vazio.hidden = true;
  lateral?.classList.add('aberto');
}

/**
 * Carrega e renderiza o mapa interativo de conexões dentro da seção `#mapa`.
 * @param {object} opcoes
 * @param {HTMLElement} opcoes.container
 * @param {object} opcoes.produto
 * @param {number|null} [opcoes.dn]
 * @param {string|null} [opcoes.whatsappUrl]
 */
export async function abrirMapaConexoes({
  container,
  produto,
  dn = null,
  whatsappUrl = null,
}) {
  const titulo = container.querySelector('#mTitulo');
  const palco = container.querySelector('#mPalco');
  const aviso = container.querySelector('#mAviso');
  const lateral = container.querySelector('#lateral');
  const vazio = container.querySelector('#lVazio');
  const conteudo = container.querySelector('#lConteudo');
  const btnZap = container.querySelector('#btnMapaZap');

  if (titulo) titulo.textContent = produto?.nome || 'Mapa de conexões';

  if (btnZap) {
    if (whatsappUrl) {
      btnZap.href = whatsappUrl;
      btnZap.hidden = false;
    } else {
      btnZap.hidden = true;
    }
  }

  if (vazio) vazio.hidden = false;
  if (conteudo) {
    conteudo.hidden = true;
    conteudo.replaceChildren();
  }
  lateral?.classList.remove('aberto');

  if (!produto?.slug) {
    renderizarMapaIndisponivel(palco, aviso, lateral, vazio, conteudo);
    return;
  }

  let dados;
  try {
    dados = await buscarMapaProduto(produto.slug, dn);
  } catch {
    renderizarMapaIndisponivel(palco, aviso, lateral, vazio, conteudo);
    return;
  }

  if (!mapaDisponivel(produto, dados)) {
    renderizarMapaIndisponivel(palco, aviso, lateral, vazio, conteudo);
    return;
  }

  const img = document.createElement('img');
  // O mapa específico tem prioridade; produto.imagem mantém compatibilidade antiga.
  img.src = resolverUrlImagem(dados?.imagemMapa || produto?.imagemMapa || produto?.imagem);
  img.alt = `Mapa de conexões — ${produto.nome}`;
  img.addEventListener('error', () => {
    renderizarMapaIndisponivel(palco, aviso, lateral, vazio, conteudo);
  });

  const botoes = dados.pontos.map((ponto) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mapa-ponto';
    btn.textContent = String(ponto.numero);
    btn.setAttribute('aria-label', `Ponto ${ponto.numero}: ${ponto.nome}`);
    btn.setAttribute('aria-pressed', 'false');

    // Posicionamento em % aplicado via CSSOM para cumprir o CSP (sem style inline)
    btn.style.left = `${ponto.x}%`;
    btn.style.top = `${ponto.y}%`;

    btn.addEventListener('click', () => {
      for (const outro of botoes) {
        outro.classList.remove('sel');
        outro.setAttribute('aria-pressed', 'false');
      }
      btn.classList.add('sel');
      btn.setAttribute('aria-pressed', 'true');
      renderizarDetalhesPonto(conteudo, vazio, lateral, ponto, dn);
    });

    return btn;
  });

  palco?.replaceChildren(img, ...botoes);

  if (aviso) {
    aviso.textContent =
      dn != null
        ? `Medidas exibidas considerando tubo DN ${dn} mm.`
        : 'Selecione um ponto numerado para ver o encaixe e as medidas.';
  }
}
