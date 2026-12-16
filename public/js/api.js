// Funcoes de chamada a API (fetch). Frente: compartilhado.

// Chamadas à API. Todas devolvem o JSON da resposta ou lançam ErroApi.
// O servidor sempre responde erros como { erro: { codigo, mensagem, campos? } }.

export class ErroApi extends Error {
  constructor(status, codigo, mensagem, campos, pendencias) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status; // 0 = não chegou ao servidor
    this.codigo = codigo;
    this.campos = campos; // lista de campos inválidos (erro 400 de validação)
    this.pendencias = pendencias; // lista da validação de publicação (erro 422)
  }
}

async function requisitar(metodo, caminho, opcoes) {
  let resposta;

  try {
    resposta = await fetch(caminho, { method: metodo, credentials: 'same-origin', ...opcoes });
  } catch {
    throw new ErroApi(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor.');
  }

  let dados = null;
  
  if ((resposta.headers.get('content-type') || '').includes('application/json')) {
    try {
      dados = await resposta.json();
    } catch {
      dados = null;
    }
  }

  if (!resposta.ok) {
    const e = (dados && dados.erro) || {};
    throw new ErroApi(resposta.status, e.codigo || 'ERRO', e.mensagem || 'Erro inesperado.', e.campos, e.pendencias);
  }
  return dados;
}

function comJson(corpo) {
  return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) };
}

export const api = {
  get: (caminho) => requisitar('GET', caminho),
  post: (caminho, corpo) => requisitar('POST', caminho, corpo === undefined ? {} : comJson(corpo)),
  put: (caminho, corpo) => requisitar('PUT', caminho, comJson(corpo)),
  // Upload: o navegador define o Content-Type do multipart sozinho
  enviarArquivo: (caminho, formData) => requisitar('POST', caminho, { body: formData }),
};
