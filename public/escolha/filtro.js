// Filtro do Guia de Escolha nos modos leigo e técnico. Frente: A.
// Alinhado ao contrato POST /api/recomendacoes e GET /api/produtos do backend.

import { api } from '../js/api.js';
import { limparRespostasOcultas, obterPerguntasVisiveis } from './visibilidade.js';

export const PERGUNTAS_LEIGO = [
  {
    id: 'instalar',
    titulo: '1. O que você vai instalar?',
    opcoes: [
      { valor: 'ESGOTO', rotulo: 'Esgoto da casa', icone: 'bi-house-door' },
      { valor: 'GORDURA', rotulo: 'Gordura da cozinha', icone: 'bi-egg-fried' },
      { valor: 'CHUVA', rotulo: 'Água da chuva', icone: 'bi-cloud-rain' },
      { valor: 'ELETRICA', rotulo: 'Parte elétrica', icone: 'bi-lightning-charge' },
      { valor: 'NAO_SEI', rotulo: 'Não sei', icone: 'bi-question-circle' },
    ],
  },
  {
    id: 'local',
    titulo: '2. Onde a caixa vai ficar?',
    opcoes: [
      { valor: 'PEDESTRE', rotulo: 'Calçada ou jardim (só pedestre)', icone: 'bi-person-walking' },
      { valor: 'VEICULAR', rotulo: 'Garagem ou rua (passa carro)', icone: 'bi-car-front' },
    ],
  },
  {
    id: 'canos',
    titulo: '3. Quantos canos chegam nela?',
    opcoes: [
      { valor: 1, rotulo: '1 cano', icone: 'bi-1-circle' },
      { valor: 2, rotulo: '2 canos', icone: 'bi-2-circle' },
      { valor: 3, rotulo: '3 canos', icone: 'bi-3-circle' },
      { valor: 4, rotulo: '4 canos', icone: 'bi-4-circle' },
    ],
  },
  {
    id: 'dn',
    titulo: '4. Qual a grossura do cano?',
    opcoes: [
      { valor: 50, rotulo: 'Fino (50 mm)', icone: 'bi-circle' },
      { valor: 75, rotulo: 'Médio (75 mm)', icone: 'bi-circle' },
      { valor: 100, rotulo: 'Grosso (100 mm)', icone: 'bi-circle' },
      { valor: 150, rotulo: 'Grande (150 mm)', icone: 'bi-circle' },
      { valor: null, rotulo: 'Não sei', icone: 'bi-question-circle' },
    ],
  },
];

/** Valida se todas as perguntas visíveis do modo leigo possuem resposta. */
export function validarSelecaoLeigo(respostas = {}) {
  const visiveis = obterPerguntasVisiveis(respostas);
  const pendente = visiveis.find(
    (id) => respostas[id] === undefined || respostas[id] === ''
  );

  if (pendente) {
    return {
      valido: false,
      mensagem: 'Responda todas as perguntas visíveis para ver a recomendação.',
    };
  }

  return { valido: true, mensagem: '' };
}

/** Monta o corpo de POST /api/recomendacoes no modo leigo sem campos ocultos. */
export function montarPayloadLeigo(respostas = {}) {
  const limpas = limparRespostasOcultas(respostas);
  return {
    modo: 'leigo',
    instalar: limpas.instalar,
    local: limpas.local,
    canos: Number(limpas.canos),
    dn: limpas.dn ?? null,
  };
}

/** Monta o corpo de POST /api/recomendacoes no modo técnico conforme o contrato. */
export function montarPayloadTecnico(campos = {}) {
  const payload = { modo: 'tecnico' };
  const textos = ['categoria', 'sistema', 'norma', 'observacoes'];

  for (const chave of textos) {
    const valor = typeof campos[chave] === 'string' ? campos[chave].trim() : '';
    if (valor) payload[chave] = valor;
  }

  payload.dn = campos.dn ? Number(campos.dn) : null;
  return payload;
}

function preencherSelectUnico(select, valores, textoPadrao) {
  if (!select) return;
  const unicos = [...new Set(valores.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  );

  const opcaoPadrao = document.createElement('option');
  opcaoPadrao.value = '';
  opcaoPadrao.textContent = textoPadrao;

  const opcoes = unicos.map((valor) => {
    const opt = document.createElement('option');
    opt.value = valor;
    opt.textContent = valor;
    return opt;
  });

  select.replaceChildren(opcaoPadrao, ...opcoes);
}

function renderizarPerguntasLeigo(containerLeigo, respostas, aoSelecionar) {
  const visiveis = new Set(obterPerguntasVisiveis(respostas));
  const blocos = [];

  for (const pergunta of PERGUNTAS_LEIGO) {
    if (!visiveis.has(pergunta.id)) continue;

    const fieldset = document.createElement('fieldset');
    fieldset.className = 'perg mb-3';

    const legend = document.createElement('legend');
    legend.className = 'fw-bold mb-2';
    legend.textContent = pergunta.titulo;

    const grupo = document.createElement('div');
    grupo.className = 'd-grid gap-2';

    for (const opcao of pergunta.opcoes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn op';
      const selecionada = respostas[pergunta.id] === opcao.valor;
      btn.setAttribute('aria-pressed', String(selecionada));

      const icone = document.createElement('i');
      icone.className = `bi ${opcao.icone}`;
      icone.setAttribute('aria-hidden', 'true');

      const texto = document.createElement('span');
      texto.textContent = opcao.rotulo;

      btn.append(icone, texto);
      btn.addEventListener('click', () => aoSelecionar(pergunta.id, opcao.valor));
      grupo.appendChild(btn);
    }

    fieldset.append(legend, grupo);
    blocos.push(fieldset);
  }

  containerLeigo.replaceChildren(...blocos);
}

/**
 * Inicializa o filtro do Guia de Escolha dentro do contêiner da rota.
 * @param {object} opcoes
 * @param {HTMLElement} opcoes.container
 * @param {Array} [opcoes.produtos] Lista já carregada de GET /api/produtos
 * @param {Function} [opcoes.aoRecomendar] Callback (respostaApi, selecao)
 * @param {Function} [opcoes.aoLimpar] Callback ao limpar filtros
 * @param {Function} [opcoes.aoErro] Callback ao falhar requisição de recomendação
 */
export async function inicializarFiltro({
  container,
  produtos = null,
  aoRecomendar,
  aoLimpar,
  aoErro,
}) {
  const nvLeigo = container.querySelector('#nvLeigo');
  const nvTec = container.querySelector('#nvTec');
  const formEscolha = container.querySelector('#formEscolha');
  const formLeigo = container.querySelector('#formLeigo');
  const formTec = container.querySelector('#formTec');
  const selectCat = container.querySelector('#t_cat');
  const selectSis = container.querySelector('#t_sis');
  const inputNorma = container.querySelector('#t_norma');
  const selectDn = container.querySelector('#t_dn');
  const inputObs = container.querySelector('#t_obs');
  const filtroErro = container.querySelector('#filtroErro');
  const btnLimpar = container.querySelector('#btnLimpar');
  const btnRecomendar = container.querySelector('#btnRecomendar');

  let modo = 'leigo';
  let respostasLeigo = {};
  let enviando = false;

  function mostrarErro(mensagem) {
    if (!filtroErro) return;
    filtroErro.textContent = mensagem;
    filtroErro.hidden = !mensagem;
  }

  function alternarModo(novoModo) {
    modo = novoModo;
    const ehLeigo = modo === 'leigo';
    nvLeigo?.setAttribute('aria-pressed', String(ehLeigo));
    nvTec?.setAttribute('aria-pressed', String(!ehLeigo));
    if (formLeigo) formLeigo.hidden = !ehLeigo;
    if (formTec) formTec.hidden = ehLeigo;
    mostrarErro('');
  }

  function selecionarOpcaoLeigo(id, valor) {
    const anteriores = respostasLeigo;
    const proximas = { ...anteriores, [id]: valor };
    respostasLeigo = limparRespostasOcultas(proximas, anteriores);
    mostrarErro('');
    atualizarLeigo();
  }

  function atualizarLeigo() {
    if (!formLeigo) return;
    renderizarPerguntasLeigo(formLeigo, respostasLeigo, selecionarOpcaoLeigo);
  }

  async function carregarOpcoesTecnicas() {
    try {
      const lista = produtos ?? (await api.get('/api/produtos'));
      preencherSelectUnico(
        selectCat,
        lista.map((p) => p.categoria),
        'Todas as categorias'
      );
      preencherSelectUnico(
        selectSis,
        lista.map((p) => p.sistema),
        'Selecione'
      );
    } catch {
      mostrarErro('Não foi possível carregar as opções do catálogo agora.');
    }
  }

  nvLeigo?.addEventListener('click', () => alternarModo('leigo'));
  nvTec?.addEventListener('click', () => alternarModo('tecnico'));

  btnLimpar?.addEventListener('click', () => {
    respostasLeigo = {};
    formEscolha?.reset();
    mostrarErro('');
    atualizarLeigo();
    aoLimpar?.();
  });

  formEscolha?.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (enviando) return;

    let payload;
    if (modo === 'leigo') {
      const validacao = validarSelecaoLeigo(respostasLeigo);
      if (!validacao.valido) {
        mostrarErro(validacao.mensagem);
        return;
      }
      payload = montarPayloadLeigo(respostasLeigo);
    } else {
      payload = montarPayloadTecnico({
        categoria: selectCat?.value,
        sistema: selectSis?.value,
        norma: inputNorma?.value,
        dn: selectDn?.value,
        observacoes: inputObs?.value,
      });
    }

    mostrarErro('');
    enviando = true;
    if (btnRecomendar) btnRecomendar.disabled = true;

    try {
      const resposta = await api.post('/api/recomendacoes', payload);
      aoRecomendar?.(resposta, {
        modo,
        dn: resposta?.dn ?? payload.dn ?? null,
        payload,
      });
    } catch (erro) {
      mostrarErro('Não foi possível obter a recomendação agora. Tente novamente.');
      aoErro?.(erro);
    } finally {
      enviando = false;
      if (btnRecomendar) btnRecomendar.disabled = false;
    }
  });

  atualizarLeigo();
  await carregarOpcoesTecnicas();
}
