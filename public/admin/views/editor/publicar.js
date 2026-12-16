import { api } from '../../../js/api.js';
import { criarVisualizacaoGuia } from '../../../montagem/visualizacao.js';

/** Cria elementos com texto simples para manter seguros os dados recebidos da API. */
function criarElemento(tag, classe = '', texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

/** Abre a prévia compartilhada com o guia público, sem iniciar uma instalação. */
export function abrirPreviaGuia(guia, nomeProduto) {
  const janela = criarElemento('dialog', 'admin-preview-dialog');
  janela.setAttribute('aria-labelledby', 'titulo-previa-guia');

  const barra = criarElemento('header', 'admin-preview-heading');
  const titulo = criarElemento('h2', '', `Pré-visualização · ${nomeProduto}`);
  titulo.id = 'titulo-previa-guia';
  const botaoFechar = criarElemento('button', 'admin-button secondary', 'Fechar');
  botaoFechar.type = 'button';
  barra.append(titulo, botaoFechar);

  const conteudo = criarElemento('div', 'admin-preview-content');
  conteudo.append(criarVisualizacaoGuia(guia, { modoPrevia: true }));
  janela.append(barra, conteudo);
  document.body.append(janela);

  // Fechar pelo botão, pela área externa ou pela tecla Escape remove a janela temporária.
  const fechar = () => {
    if (janela.open) janela.close();
    janela.remove();
  };
  botaoFechar.addEventListener('click', fechar);
  janela.addEventListener('click', (evento) => {
    if (evento.target === janela) fechar();
  });
  janela.addEventListener('close', () => janela.remove(), { once: true });
  janela.showModal();
  botaoFechar.focus();
}

/** Carrega a prévia pela API administrativa para o botão no cabeçalho do editor. */
export async function carregarPreviaGuia(produto) {
  const guia = await api.get(`/api/admin/produtos/${encodeURIComponent(produto.id)}/previa`);
  abrirPreviaGuia(guia, produto.nome);
}

/** Retorna os quatro itens do diagnóstico e a etapa mais útil para o atalho de correção. */
function montarDiagnostico(guia, produto, pendenciasServidor = []) {
  const etapas = guia.etapas || [];
  const primeiraEtapaSemTitulo = etapas.find((etapa) => !etapa.titulo.trim());
  const primeiraEtapaSemTexto = etapas.find((etapa) => !etapa.texto.trim());
  const primeiraEtapaSemChecklist = etapas.find((etapa) => etapa.critica && !etapa.checklist.length);
  const camposTecnicos = [
    produto.slug, produto.nome, produto.categoria, produto.sistema, produto.carga,
    produto.dnMin, produto.dnMax, produto.entradasMax, produto.medidaInterna,
    produto.pesoKg,
  ];
  const dadosTecnicosCompletos = camposTecnicos.every((valor) => valor !== null && valor !== undefined && valor !== '');

  const itens = [
    {
      nome: 'Todas as etapas têm título',
      ok: etapas.length > 0 && !primeiraEtapaSemTitulo,
      detalhe: primeiraEtapaSemTitulo ? `Etapa ${primeiraEtapaSemTitulo.ordem}: título obrigatório` : 'Todas as etapas têm título',
      ordem: primeiraEtapaSemTitulo?.ordem,
    },
    {
      nome: 'Instruções preenchidas',
      ok: etapas.length > 0 && !primeiraEtapaSemTexto,
      detalhe: primeiraEtapaSemTexto ? `Etapa ${primeiraEtapaSemTexto.ordem}: instruções obrigatórias` : 'Instruções preenchidas',
      ordem: primeiraEtapaSemTexto?.ordem,
    },
    {
      nome: 'Checklist das etapas críticas',
      ok: !primeiraEtapaSemChecklist,
      detalhe: primeiraEtapaSemChecklist
        ? `Etapa ${primeiraEtapaSemChecklist.ordem}: checklist obrigatório vazio`
        : 'Checklists obrigatórios preenchidos',
      ordem: primeiraEtapaSemChecklist?.ordem,
    },
    {
      nome: 'Dados técnicos completos',
      ok: dadosTecnicosCompletos,
      detalhe: dadosTecnicosCompletos ? 'Dados técnicos completos' : 'Há dados técnicos não informados na ficha protegida',
      secao: 'dados',
    },
  ];

  // Pendências adicionais do servidor continuam visíveis, mesmo que não estejam nos quatro itens do resumo.
  const outrasPendencias = pendenciasServidor.filter((pendencia) => !itens.some((item) => item.detalhe === pendencia));
  return { itens, outrasPendencias };
}

/** Desenha uma linha do diagnóstico com símbolo, descrição e atalho opcional de correção. */
function criarLinhaDiagnostico(item, aoIrParaEtapa, aoIrParaDados) {
  const linha = criarElemento('div', `publication-row ${item.ok ? 'is-ok' : 'is-pending'}`);
  const icone = criarElemento('span', 'publication-icon', item.ok ? '✓' : '×');
  icone.setAttribute('aria-hidden', 'true');
  const texto = criarElemento('p', 'publication-row-text', item.ok ? item.nome : item.detalhe);
  linha.append(icone, texto);

  if (!item.ok && item.ordem) {
    const botaoEtapa = criarElemento('button', 'admin-button secondary publication-row-action', `Ir para a etapa ${item.ordem}`);
    botaoEtapa.type = 'button';
    botaoEtapa.addEventListener('click', () => aoIrParaEtapa(item.ordem));
    linha.append(botaoEtapa);
  } else if (!item.ok && item.secao === 'dados') {
    const botaoDados = criarElemento('button', 'admin-button secondary publication-row-action', 'Ver dados técnicos');
    botaoDados.type = 'button';
    botaoDados.addEventListener('click', aoIrParaDados);
    linha.append(botaoDados);
  }
  return linha;
}

/** Renderiza a revisão automática com os estados e a hierarquia visual do mockup. */
export async function renderPublicar(container, produto, atualizarDetalhe = () => {}, {
  aoNaoAutorizado,
  aoIrParaEtapa = () => {},
  aoIrParaDados = () => {},
} = {}) {
  const pagina = criarElemento('section', 'publication-page');
  const diagnostico = criarElemento('section', 'publication-card');
  diagnostico.setAttribute('aria-labelledby', 'titulo-diagnostico');
  const titulo = criarElemento('h2', '', 'Diagnóstico automático');
  titulo.id = 'titulo-diagnostico';
  const resumo = criarElemento('p', 'publication-summary', 'Verificando o guia…');
  const linhas = criarElemento('div', 'publication-rows');
  diagnostico.append(titulo, resumo, linhas);

  const rodape = criarElemento('div', 'publication-footer');
  const instrucao = criarElemento('p', 'publication-instruction', '');
  const botaoPublicacao = criarElemento('button', 'admin-button publication-submit', 'Publicar versão');
  botaoPublicacao.type = 'button';
  rodape.append(instrucao, botaoPublicacao);
  pagina.append(diagnostico, rodape);
  container.replaceChildren(pagina);

  let guia;
  let quantidadePendencias = 0;
  let pendenciasServidor = [];
  const exibirDiagnostico = () => {
    const resultado = montarDiagnostico(guia, produto, pendenciasServidor);
    linhas.replaceChildren();
    resultado.itens.forEach((item) => linhas.append(criarLinhaDiagnostico(item, aoIrParaEtapa, aoIrParaDados)));
    resultado.outrasPendencias.forEach((pendencia) => {
      linhas.append(criarLinhaDiagnostico({ ok: false, detalhe: pendencia }, aoIrParaEtapa, aoIrParaDados));
    });

    const errosLocais = resultado.itens.filter((item) => !item.ok).length + resultado.outrasPendencias.length;
    quantidadePendencias = errosLocais;
    resumo.textContent = errosLocais
      ? `Encontramos ${errosLocais} ${errosLocais === 1 ? 'pendência crítica' : 'pendências críticas'}.`
      : 'Nenhuma pendência crítica encontrada.';
    instrucao.textContent = errosLocais
      ? 'Corrija a pendência para liberar a publicação.'
      : 'O guia está pronto para ser publicado.';
    botaoPublicacao.disabled = errosLocais > 0 && produto.statusGuia !== 'PUBLICADO';
    botaoPublicacao.textContent = produto.statusGuia === 'PUBLICADO' ? 'Despublicar versão' : 'Publicar versão';
    botaoPublicacao.classList.toggle('is-despublicar', produto.statusGuia === 'PUBLICADO');
  };

  // A prévia administrativa fornece os mesmos dados que aparecem ao abrir a visualização.
  try {
    guia = await api.get(`/api/admin/produtos/${encodeURIComponent(produto.id)}/previa`);
    exibirDiagnostico();
  } catch (erro) {
    if (erro?.status === 401) {
      aoNaoAutorizado?.();
      return;
    }
    resumo.textContent = 'Não foi possível verificar as etapas deste guia.';
    instrucao.textContent = 'Atualize a tela e tente novamente.';
    botaoPublicacao.disabled = true;
  }

  // Publica ou despublica por endpoint e mantém o servidor como decisão final da validação.
  botaoPublicacao.addEventListener('click', async () => {
    if (botaoPublicacao.disabled) return;
    const estavaPublicado = produto.statusGuia === 'PUBLICADO';
    if (estavaPublicado && !window.confirm('Despublicar este guia? Ele deixará de ficar disponível publicamente.')) return;

    botaoPublicacao.disabled = true;
    try {
      const acao = estavaPublicado ? 'despublicar' : 'publicar';
      const resultado = await api.post(`/api/admin/produtos/${encodeURIComponent(produto.id)}/${acao}`);
      produto.statusGuia = resultado.statusGuia;
      atualizarDetalhe({ statusGuia: resultado.statusGuia });
      exibirDiagnostico();
      if (resultado.statusGuia === 'PUBLICADO' && resultado.avisos?.length) {
        instrucao.textContent = `Publicado com recomendações: ${resultado.avisos.join(' ')}`;
      } else {
        instrucao.textContent = resultado.statusGuia === 'PUBLICADO' ? 'Guia publicado com sucesso.' : 'Guia despublicado com sucesso.';
      }
    } catch (erro) {
      if (erro?.status === 401) {
        aoNaoAutorizado?.();
        return;
      }
      if (erro?.status === 422 && erro.codigo === 'GUIA_INCOMPLETO') {
        pendenciasServidor = Array.isArray(erro.pendencias) ? erro.pendencias : [];
        exibirDiagnostico();
        instrucao.textContent = 'Corrija a pendência para liberar a publicação.';
      } else {
        instrucao.textContent = 'Não foi possível concluir a alteração. Tente novamente.';
      }
    } finally {
      botaoPublicacao.disabled = quantidadePendencias > 0 && produto.statusGuia !== 'PUBLICADO';
    }
  });
}
