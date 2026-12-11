import fs from 'node:fs';
import path from 'node:path';
import { env } from './config/env';
import { criarApp } from './app';
import { encerrarPool, testarConexao } from './db/conexao';

async function iniciar() {
  const base = path.resolve(process.cwd(), env.UPLOAD_DIR);
  fs.mkdirSync(path.join(base, 'imagens'), { recursive: true });
  fs.mkdirSync(path.join(base, 'manuais'), { recursive: true });

  try {
    await testarConexao();
  } catch {
    console.error(
      `Não foi possível conectar ao banco (host=${env.DB_HOST}:${env.DB_PORT}, banco=${env.DB_NAME}, usuário=${env.DB_USER}).`,
    );
    console.error('Confira o .env e se o db/criar-banco.sql foi executado.');
    process.exit(1);
  }

  const app = criarApp();
  const servidor = app.listen(env.PORT, () => {
    console.log(`Servidor no ar em http://localhost:${env.PORT}`);
  });

  const encerrar = () => {
    console.log('Encerrando...');
    servidor.close(async () => {
      await encerrarPool();
      process.exit(0);
    });
  };
  process.on('SIGINT', encerrar);
  process.on('SIGTERM', encerrar);
}

iniciar();