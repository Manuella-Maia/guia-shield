const criarElemento = (tag, classe, texto) => {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
};

function criarEscudo() {
  const escudo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  escudo.setAttribute('viewBox', '0 0 72 84');
  escudo.setAttribute('class', 'erro404__escudo');
  escudo.setAttribute('fill', 'none');
  escudo.setAttribute('aria-hidden', 'true');
  const caminhoEscudo = document.createElementNS(escudo.namespaceURI, 'path');
  caminhoEscudo.setAttribute('d', 'M36 3 67 15v25c0 20-13 34-31 41C18 74 5 60 5 40V15L36 3Z');
  caminhoEscudo.setAttribute('stroke', 'currentColor');
  caminhoEscudo.setAttribute('stroke-width', '2');
  const caminhoRota = document.createElementNS(escudo.namespaceURI, 'path');
  caminhoRota.setAttribute('d', 'M27 48c0-9 8-15 18-15h7m0 0-5-5m5 5-5 5');
  caminhoRota.setAttribute('stroke', '#9aaabd');
  caminhoRota.setAttribute('stroke-width', '2');
  caminhoRota.setAttribute('stroke-linecap', 'round');
  caminhoRota.setAttribute('stroke-linejoin', 'round');
  caminhoRota.setAttribute('stroke-dasharray', '2 7');
  const ponto = document.createElementNS(escudo.namespaceURI, 'circle');
  ponto.setAttribute('cx', '36');
  ponto.setAttribute('cy', '59');
  ponto.setAttribute('r', '3');
  ponto.setAttribute('stroke', '#00a1b5');
  ponto.setAttribute('stroke-width', '2');
  escudo.append(caminhoEscudo, caminhoRota, ponto);
  return escudo;
}

function criarCabecalho() {
  const cabecalho = criarElemento('header', 'erro404__cabecalho');
  const marca = criarElemento('a', 'erro404__marca');
  marca.href = '/';
  marca.setAttribute('aria-label', 'MBR Shield — página inicial');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 28');
  icon.setAttribute('aria-hidden', 'true');
  const shield = document.createElementNS(icon.namespaceURI, 'path');
  shield.setAttribute('d', 'M12 1 22 5v8c0 7-4 11-10 14C6 24 2 20 2 13V5l10-4Z');
  const check = document.createElementNS(icon.namespaceURI, 'path');
  check.setAttribute('d', 'm8 13 3 3 5-6');
  icon.append(shield, check);
  marca.append(icon, criarElemento('span', '', 'MBR Shield'));
  cabecalho.append(marca);
  return cabecalho;
}

export function renderizar({ container, caminho = window.location.pathname }) {
  document.body.classList.add('pagina-404');
  document.title = 'Página não encontrada - MBR Shield';

  const cabecalho = criarCabecalho();
  const conteudo = criarElemento('section', 'erro404');
  conteudo.setAttribute('aria-labelledby', 'erro404-titulo');

  const ilustracao = criarElemento('div', 'erro404__ilustracao');
  ilustracao.append(criarEscudo());

  const selo = criarElemento('p', 'erro404__selo', 'ERRO 404 • PÁGINA NÃO ENCONTRADA');
  const titulo = criarElemento('h1', 'erro404__titulo', 'Não encontramos o endereço que você tentou acessar.');
  titulo.id = 'erro404-titulo';
  const descricao = criarElemento('p', 'erro404__descricao', 'O link pode ter sido movido, removido ou conter um erro de digitação. Retorne ao painel principal para continuar navegando com segurança.');

  const acoes = criarElemento('div', 'erro404__acoes');
  const inicio = criarElemento('a', 'erro404__botao erro404__botao--principal');
  inicio.href = '/';
  const seta = criarElemento('span', '', '←');
  seta.setAttribute('aria-hidden', 'true');
  inicio.append(seta, document.createTextNode(' Voltar para o Início'));

  const voltar = criarElemento('button', 'erro404__botao erro404__botao--secundario', 'Voltar à página anterior');
  voltar.type = 'button';
  voltar.addEventListener('click', () => {
    if (window.history.length > 1) window.history.back();
    else window.location.assign('/');
  });
  acoes.append(inicio, voltar);

  const rodape = criarElemento('footer', 'erro404__rodape');
  const rota = criarElemento('code', 'erro404__rota', `Rota solicitada: ${caminho}`);
  const relatar = criarElemento('a', 'erro404__relatar', 'Reportar link quebrado');
  relatar.href = 'mailto:ecocaixas@yahoo.com.br?subject=Link%20quebrado%20-%20MBR%20Shield';
  rodape.append(rota, relatar);

  conteudo.append(ilustracao, selo, titulo, descricao, acoes, rodape);
  container.className = 'erro404__pagina';
  container.replaceChildren(cabecalho, conteudo);

  return () => document.body.classList.remove('pagina-404');
}
