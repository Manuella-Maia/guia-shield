/** Resolve nomes do catálogo para a rota estática e preserva URLs já completas. */
export function resolverUrlImagem(caminho) {
  if (!caminho) return null;
  return /^(\/|https?:\/\/|data:)/i.test(caminho)
    ? caminho
    : `/uploads/imagens/${encodeURIComponent(caminho)}`;
}
