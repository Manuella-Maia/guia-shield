// Login e logout do administrador. Frente: C.
import bcrypt from 'bcryptjs';
import type { Request } from 'express';
import { ErroHttp } from '../middlewares/erros.middleware';
import * as usuarios from '../repositories/usuario.repository';

// Só estes campos podem sair numa resposta. O hash da senha nunca sai.
export interface UsuarioLogado {
  id: number;
  nome: string;
  email: string;
}

// Hash de mentira, usado quando o e-mail não existe: assim o servidor gasta o mesmo
// tempo nos dois casos e ninguém descobre quais e-mails existem medindo a resposta.
const HASH_FALSO = bcrypt.hashSync('senha-que-nunca-sera-usada', 10);

export async function autenticar(email: string, senha: string): Promise<UsuarioLogado> {
  const usuario = await usuarios.buscarPorEmail(email);
  const confere = await bcrypt.compare(senha, usuario?.senhaHash ?? HASH_FALSO);

  // Mesma mensagem e mesmo 401 para e-mail inexistente e senha errada
  if (!usuario || !confere) {
    throw new ErroHttp(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.');
  }
  return { id: usuario.id, nome: usuario.nome, email: usuario.email };
}

// regenerate e destroy usam função de retorno (callback), não promessa: embrulhamos em Promise
function regenerarSessao(req: Request): Promise<void> {
  return new Promise((ok, erro) => req.session.regenerate((e) => (e ? erro(e) : ok())));
}

function destruirSessao(req: Request): Promise<void> {
  return new Promise((ok, erro) => req.session.destroy((e) => (e ? erro(e) : ok())));
}

// Cria um id de sessão novo antes de gravar o usuário (evita fixação de sessão)
export async function iniciarSessao(req: Request, usuarioId: number): Promise<void> {
  await regenerarSessao(req);
  req.session.usuarioId = usuarioId;
}

export async function encerrarSessao(req: Request): Promise<void> {
  await destruirSessao(req);
}