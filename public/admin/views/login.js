import { api } from '../../js/api.js';

const MENSAGEM_CREDENCIAIS = 'E-mail ou senha incorretos.';

function criarElemento(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function mensagemDoErro(erro) {
  if (erro?.status === 401) return MENSAGEM_CREDENCIAIS;
  if (erro?.status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  if (erro?.status === 400) return 'Confira o e-mail e a senha e tente novamente.';
  if (erro?.status === 0) return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  return 'Não foi possível entrar agora. Tente novamente em instantes.';
}

function criarCampoEmail() {
  const grupo = criarElemento('div', 'login-field');
  const label = criarElemento('label', '', 'E-mail');
  label.htmlFor = 'login-email';

  const input = criarElemento('input');
  input.id = 'login-email';
  input.name = 'email';
  input.type = 'email';
  input.autocomplete = 'username';
  input.inputMode = 'email';
  input.maxLength = 150;
  input.placeholder = 'nome@empresa.com.br';
  input.required = true;

  grupo.append(label, input);
  return { grupo, input };
}

function criarCampoSenha() {
  const grupo = criarElemento('div', 'login-field');
  const label = criarElemento('label', '', 'Senha');
  label.htmlFor = 'login-password';

  const controle = criarElemento('div', 'password-control');
  const input = criarElemento('input');
  input.id = 'login-password';
  input.name = 'senha';
  input.type = 'password';
  input.autocomplete = 'current-password';
  input.maxLength = 100;
  input.placeholder = 'Digite sua senha';
  input.required = true;

  const botaoAlternar = criarElemento('button', 'password-toggle');
  botaoAlternar.type = 'button';
  botaoAlternar.setAttribute('aria-label', 'Mostrar senha');
  botaoAlternar.setAttribute('aria-controls', input.id);
  botaoAlternar.setAttribute('aria-pressed', 'false');
  botaoAlternar.title = 'Mostrar senha';

  const icone = criarElemento('i', 'bi bi-eye');
  icone.setAttribute('aria-hidden', 'true');
  botaoAlternar.append(icone);
  controle.append(input, botaoAlternar);
  grupo.append(label, controle);

  return { grupo, input, botaoAlternar, icone };
}

function criarTela(container) {
  const shell = criarElemento('section', 'login-shell');
  shell.setAttribute('aria-label', 'Acesso administrativo MBR Shield');

  const painelMarca = criarElemento('aside', 'login-brand-panel');
  const textoMarca = criarElemento('div', 'brand-copy');
  textoMarca.append(
    criarElemento('p', 'brand-eyebrow', 'MBR Shield'),
    criarElemento('h1', '', 'Guia Shield'),
    criarElemento('p', 'brand-description', 'Guia de Escolha e Guia de Montagem'),
  );

  const ilustracao = criarElemento('img', 'login-illustration');
  ilustracao.src = '/img/homem.jpeg';
  ilustracao.alt = '';
  ilustracao.setAttribute('aria-hidden', 'true');

  painelMarca.append(
    textoMarca,
    ilustracao,
    criarElemento('p', 'brand-promise', 'Simplificado: orientações do produto à obra'),
  );

  const painelFormulario = criarElemento('section', 'login-form-panel');
  painelFormulario.setAttribute('aria-labelledby', 'login-title');
  const cartao = criarElemento('div', 'login-card');

  const logo = criarElemento('img', 'mbr-logo');
  logo.src = '/img/logo.jpeg';
  logo.alt = 'MBR Shield';

  const titulo = criarElemento('h2', '', 'Acesse o painel');
  titulo.id = 'login-title';

  const formulario = criarElemento('form', 'login-form');
  formulario.noValidate = true;

  const campoEmail = criarCampoEmail();
  const campoSenha = criarCampoSenha();
  const feedback = criarElemento('p', 'login-feedback');
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');
  feedback.hidden = true;

  const botaoEnviar = criarElemento('button', 'login-submit');
  botaoEnviar.type = 'submit';
  const textoBotao = criarElemento('span', 'submit-label', 'Entrar');
  const indicador = criarElemento('span', 'submit-spinner');
  indicador.setAttribute('aria-hidden', 'true');
  indicador.hidden = true;
  botaoEnviar.append(textoBotao, indicador);

  formulario.append(campoEmail.grupo, campoSenha.grupo, feedback, botaoEnviar);
  cartao.append(
    logo,
    titulo,
    criarElemento('p', 'login-subtitle', 'Entre com seu e-mail e senha'),
    formulario,
  );
  painelFormulario.append(cartao, criarElemento('p', 'login-footer', 'Acesso restrito a pessoas autorizadas.'));
  shell.append(painelMarca, painelFormulario);
  container.className = 'admin-root';
  container.replaceChildren(shell);

  return {
    formulario,
    email: campoEmail.input,
    senha: campoSenha.input,
    botaoAlternar: campoSenha.botaoAlternar,
    iconeAlternar: campoSenha.icone,
    botaoEnviar,
    textoBotao,
    indicador,
    feedback,
  };
}

export function renderizarLogin(container) {
  const tela = criarTela(container);
  const {
    formulario,
    email,
    senha,
    botaoAlternar,
    iconeAlternar,
    botaoEnviar,
    textoBotao,
    indicador,
    feedback,
  } = tela;

  const mostrarFeedback = (mensagem, tipo = 'error') => {
    feedback.textContent = mensagem;
    feedback.className = `login-feedback is-${tipo}`;
    feedback.hidden = false;
  };

  const limparFeedback = () => {
    feedback.textContent = '';
    feedback.hidden = true;
    feedback.className = 'login-feedback';
  };

  const definirCarregamento = (carregando) => {
    botaoEnviar.disabled = carregando;
    botaoEnviar.setAttribute('aria-busy', String(carregando));
    textoBotao.textContent = carregando ? 'Validando acesso' : 'Entrar';
    indicador.hidden = !carregando;
  };

  const aoAlternarSenha = () => {
    const visivel = senha.type === 'password';
    senha.type = visivel ? 'text' : 'password';
    const descricao = visivel ? 'Ocultar senha' : 'Mostrar senha';
    iconeAlternar.className = visivel ? 'bi bi-eye-slash' : 'bi bi-eye';
    botaoAlternar.setAttribute('aria-label', descricao);
    botaoAlternar.setAttribute('aria-pressed', String(visivel));
    botaoAlternar.title = descricao;
    senha.focus();
  };

  const aoEnviar = async (evento) => {
    evento.preventDefault();
    if (botaoEnviar.disabled) return;
    limparFeedback();

    const emailInformado = email.value.trim();
    const senhaInformada = senha.value;

    if (!emailInformado || !senhaInformada) {
      mostrarFeedback('Informe seu e-mail e sua senha.');
      (!emailInformado ? email : senha).focus();
      return;
    }

    definirCarregamento(true);
    let loginConfirmado = false;

    try {
      const resposta = await api.post('/api/admin/login', {
        email: emailInformado,
        senha: senhaInformada,
      });
      loginConfirmado = true;
      senha.value = '';
      const nome = resposta?.usuario?.nome;
      mostrarFeedback(
        `Acesso autenticado${nome ? ` para ${nome}` : ''}. O painel será disponibilizado na próxima etapa.`,
        'success',
      );
    } catch (erro) {
      senha.value = '';
      mostrarFeedback(mensagemDoErro(erro));
      senha.focus();
    } finally {
      definirCarregamento(false);
      if (loginConfirmado) {
        botaoEnviar.disabled = true;
        textoBotao.textContent = 'Acesso confirmado';
      }
    }
  };

  botaoAlternar.addEventListener('click', aoAlternarSenha);
  formulario.addEventListener('submit', aoEnviar);

  return () => {
    botaoAlternar.removeEventListener('click', aoAlternarSenha);
    formulario.removeEventListener('submit', aoEnviar);
  };
}
