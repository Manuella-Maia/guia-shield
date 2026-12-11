// Helpers de segurança do front. Frente: D.
// Regra do projeto: ao montar a tela, prefira element.textContent.
// Se precisar de innerHTML com texto vindo da API, passe cada valor por escapeHtml().

const SUBSTITUTOS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => SUBSTITUTOS[c]);
}