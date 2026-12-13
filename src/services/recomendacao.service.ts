// Regras de recomendacao. Frente responsavel: A.
import * as produtoRepository from '../repositories/produto.repository'

async function listarProdutos() {
  const listaProdutos = await produtoRepository.listar();

  return listaProdutos.map((produto) => ({
    slug: produto.slug,
    nome: produto.nome,
    categoria: produto.categoria,
    sistema: produto.sistema,
    carga: produto.carga,
    dnMin: produto.dnMin,
    dnMax: produto.dnMax,
    entradasMax: produto.entradasMax,
    medidaInterna: produto.medidaInterna,
    pesoKg: produto.pesoKg,
    norma: produto.norma,
    imagem: produto.imagem,
    guiaPublicado: produto.statusGuia === 'PUBLICADO',
  }));
}




async function recomendar(entrada: EntradaRecomendacao) {
  // ...
}

async function obterMapa(slug: string, dn?: number | null) {
  // ...
}

export {
  listarProdutos,
  recomendar,
  obterMapa,
};
