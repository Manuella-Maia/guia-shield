import { api } from '../js/api.js';
import { criarVisualizacaoGuia } from './visualizacao.js';

/** Cria avisos com texto simples para manter a tela segura para dados externos. */
function criarAviso(classe, mensagem) {
  const aviso = document.createElement('p');
  aviso.className = classe;
  aviso.textContent = mensagem;
  return aviso;
}

/** Carrega o guia público sem criar instalação até existir uma ação explícita do instalador. */
export async function renderizar({ container, params } = {}) {
  if (!container || !params?.slug) return undefined;

  container.replaceChildren(criarAviso('guia-carregando', 'Carregando guia de montagem…'));
  try {
    const guia = await api.get(`/api/guias/${encodeURIComponent(params.slug)}`);
    document.title = `${guia.produto.nome} | Guia de montagem`;
    container.className = 'guia-publico-container';
    container.replaceChildren(criarVisualizacaoGuia(guia));
  } catch {
    document.title = 'Guia não encontrado';
    container.className = 'guia-publico-container';
    container.replaceChildren(
      criarAviso('guia-erro', 'Não foi possível carregar este guia. Confira o endereço ou tente novamente.'),
    );
  }
}
