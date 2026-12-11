// Tipos de usuario. Frente responsavel: C.


// Tipos de usuário administrador. Espelham db/schema.sql. Frente: C.

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  senhaHash: string; // nunca devolver ao cliente
  perfil: string;
  criadoEm: Date;
}

export type UsuarioPublico = Omit<Usuario, 'senhaHash'>;
