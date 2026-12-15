// Ponto de entrada do Guia de Escolha (/escolha). Frente: A.
// Implementa o contrato renderizar(contexto) da SPA integrando filtro, resultado e galeria.

import { api } from '../js/api.js';
import { inicializarFiltro } from './filtro.js';
import { abrirMapaConexoes } from './mapa.js';
import {
  limparResultado,
  renderizarGaleria,
  renderizarResultado,
} from './resultado.js';

/**
 * Inicializa a tela do Guia de Escolha dentro do contêiner principal da SPA.
 * @param {{ container: HTMLElement }} contexto
 * @returns {Promise<() => void>} Função de limpeza executada ao sair da rota
,  */

export async function renderizar({ container }) {
  let ativo = true;
  let produtos = [];
  let dnAtual = null;
  let whatsappAtual = null;

  const secaoGaleria = container.querySelector('#galeria');
  const secaoMapa = container.querySelector('#mapa');
  const btnVoltar = container.querySelector('#btnVoltarGaleria');
  const btnVoltarRec = container.querySelector('#btnVoltarRec');
  const areaResultado = container.querySelector('#resultado');
  const areaGrade = container.querySelector('#grade');

  async function abrirMapa(produto, dn = null) {
    const dnEfetivo = dn ?? dnAtual ?? null;
    if (secaoGaleria) secaoGaleria.hidden = true;
    if (secaoMapa) secaoMapa.hidden = false;
    await abrirMapaConexoes({
      container,
      produto,
      dn: dnEfetivo,
      whatsappUrl: whatsappAtual,
    });
  }

  function voltarParaGaleria() {
    if (secaoMapa) secaoMapa.hidden = true;
    if (secaoGaleria) secaoGaleria.hidden = false;
  }

  btnVoltar?.addEventListener('click', voltarParaGaleria);
  btnVoltarRec?.addEventListener('click', voltarParaGaleria);

  try {
    produtos = await api.get('/api/produtos');
  } catch {
    produtos = [];
    renderizarResultado(areaResultado, null, {
      erro: new Error('Falha ao carregar produtos'),
      aoAbrirMapa: abrirMapa,
    });
  }

  if (!ativo) {
    return () => {
      ativo = false;
    };
  }

  renderizarGaleria(areaGrade, produtos, { aoAbrirMapa: abrirMapa });

  await inicializarFiltro({
    container,
    produtos,
    aoRecomendar(resposta, selecao) {
      dnAtual = selecao?.dn ?? resposta?.dn ?? null;
      whatsappAtual = resposta?.whatsappUrl ?? null;
      renderizarResultado(areaResultado, resposta, { aoAbrirMapa: abrirMapa });
      renderizarGaleria(areaGrade, produtos, {
        slugDestaque: resposta?.produto?.slug ?? null,
        aoAbrirMapa: abrirMapa,
      });
    },
    aoLimpar() {
      dnAtual = null;
      whatsappAtual = null;
      limparResultado(areaResultado);
      renderizarGaleria(areaGrade, produtos, { aoAbrirMapa: abrirMapa });
    },
    aoErro(erro) {
      renderizarResultado(areaResultado, null, { erro, aoAbrirMapa: abrirMapa });
      renderizarGaleria(areaGrade, produtos, { aoAbrirMapa: abrirMapa });
    },
  });

  return () => {
    ativo = false;
  };
}
