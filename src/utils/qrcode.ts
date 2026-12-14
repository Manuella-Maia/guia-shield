// Geração do QR Code do guia. Frente: C.
// Este arquivo NÃO lê o .env nem o banco: a base e o slug chegam por parâmetro,
// o que permite testar sem banco.
import { toBuffer } from 'qrcode';

const SLUG_VALIDO = /^[a-z0-9-]+$/;

export function slugEhValido(slug: string): boolean {
  return typeof slug === 'string' && slug.length >= 1 && slug.length <= 80 && SLUG_VALIDO.test(slug);
}

// Devolve exatamente BASE_URL + /guia/ + slug. Recusa slug fora do padrão e base que não seja http/https.
// Credenciais, query e hash que estejam na base são descartados (só origem e caminho entram).
export function montarUrlDoGuia(slug: string, baseUrl: string): string {
  if (!slugEhValido(slug)) throw new Error('Slug inválido para gerar o QR Code.');

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error('BASE_URL inválida.');
  }
  if (base.protocol !== 'http:' && base.protocol !== 'https:') {
    throw new Error('BASE_URL precisa usar http ou https.');
  }

  const caminho = base.pathname.replace(/\/+$/, '');
  return `${base.origin}${caminho}/guia/${slug}`;
}

// PNG para tela e impressão: 512 px, margem de 4 módulos (o mínimo para o celular ler) e
// correção de erro média. Mesmo texto gera sempre os mesmos bytes.
export async function gerarQrCodePng(url: string): Promise<Buffer> {
  if (!/^https?:\/\//i.test(url)) throw new Error('O QR Code só pode apontar para http ou https.');
  return toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', margin: 4, width: 512 });
}